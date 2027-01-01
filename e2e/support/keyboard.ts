import { expect, type Page } from "@playwright/test";

// Keyboard helpers (NUT-16 AC-4). `armFocusRecorder` lists what the page offers to Tab (from the DOM)
// and starts recording every focus change; the spec then presses Tab and compares the two. All
// measuring runs inside the page, so it sees exactly what the browser focused.
//
// A control's "label" is NOT the full accessible name: it is the `aria-label`, else the text of the
// form control's first `<label>`, else the element's visible text. A `mainTabOrder` row in
// e2e/routes.ts must use these words.

export const SKIP_LINK_NAME = "Skip to main content";

/** A focus ring is an outline of at least this many CSS pixels (UX section 8: 3 px, never less than 2). */
export const MIN_FOCUS_RING_PX = 2;

export interface Stop {
  /** See the note at the top of this file. */
  readonly label: string;
  /** Whether a solid, visible outline of at least `MIN_FOCUS_RING_PX` shows (UX section 8). */
  readonly ring: boolean;
  /** Whether the control is inside `<main>` (the page's own content, after the skip link and shell). */
  readonly inMain: boolean;
  /**
   * A native input whose parts (month, day, year) each take a Tab press while focus stays on the one
   * control. Only such a stop may need more than one press.
   */
  readonly multiPart: boolean;
}

export interface FocusPlan {
  /** The labels of what the browser should reach with Tab, in DOM order. */
  readonly expected: readonly string[];
  /** Labels of controls with a positive `tabindex`, which would break the order. */
  readonly positiveTabindex: readonly string[];
  /** How many controls the page has at all, links included even where Tab skips them. */
  readonly controlCount: number;
  /** Every tabbable control inside `<main>` in DOM order, links included even where Tab skips them. */
  readonly mainControls: readonly string[];
  /** Widgets with an interactive ARIA role that Tab cannot reach (no tabindex): must be none. */
  readonly unreachableWidgets: readonly string[];
  /** The label of the first link in the document (the skip link must be it). */
  readonly firstLink: string;
}

interface PageHelpers {
  readonly labelOf: (element: Element) => string;
  readonly ringOf: (element: Element) => boolean;
  readonly visible: (element: Element) => boolean;
  readonly stops: Stop[];
  /** Records the focused control when the focus events missed it (see `installPageHelpers`). */
  readonly reconcile: () => void;
}

declare global {
  interface Window {
    // Installed by `installPageHelpers`; read by the two evaluate calls that follow it.
    nutKeyboard?: PageHelpers;
  }
}

/** Every control Tab can reach, by tag or attribute. */
const TABBABLE_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, [contenteditable]:not([contenteditable="false"]), audio[controls], video[controls], [tabindex]';
/** ARIA roles that promise keyboard interaction: without a tabindex they cannot be reached. */
const WIDGET_SELECTOR =
  '[role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="radio"], [role="option"]';

/**
 * Whether this browser engine moves focus to links with Tab. WebKit (Safari) does not by default:
 * it needs Option+Tab, which Playwright's build does not offer. Measured, not assumed, so the specs
 * need no browser name.
 */
export async function linksAreTabbable(page: Page): Promise<boolean> {
  const probe = await page.context().newPage();
  try {
    await probe.setContent('<a href="#probe">probe</a><button type="button">probe</button>');
    await probe.keyboard.press("Tab");
    return await probe.evaluate(() => document.activeElement?.tagName === "A");
  } finally {
    await probe.close();
  }
}

/** Defines the in-page measures once and starts recording focus changes. */
async function installPageHelpers(page: Page): Promise<void> {
  await page.evaluate((minRingPx) => {
    const labelOf = (element: Element): string => {
      const aria = element.getAttribute("aria-label");
      if (aria !== null && aria.trim() !== "") return aria.trim();
      // A tick box built as a button (shadcn/ui `Checkbox`) has no text: its label names it.
      const isField =
        element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement ||
        element instanceof HTMLTextAreaElement ||
        (element instanceof HTMLButtonElement && element.getAttribute("role") === "checkbox");
      const text = isField ? element.labels?.[0]?.textContent.trim() : undefined;
      return text !== undefined && text !== "" ? text : element.textContent.trim();
    };
    const visible = (element: Element): boolean =>
      element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
    // UX section 8: the ring is an outline (never a box-shadow) that is solid and not transparent.
    const ringOf = (element: Element): boolean => {
      const style = getComputedStyle(element);
      const transparent = /^transparent$|[,/]\s*0(\.0*)?%?\s*\)$/.test(style.outlineColor);
      return (
        style.outlineStyle === "solid" &&
        parseFloat(style.outlineWidth) >= minRingPx &&
        !transparent
      );
    };
    const multiPartTypes = ["date", "time", "datetime-local", "month", "week"];
    const stops: Stop[] = [];
    let current: Element | null = null;
    const record = (target: Element): void => {
      current = target;
      stops.push({
        label: labelOf(target),
        ring: ringOf(target),
        inMain: target.closest("main") !== null,
        multiPart: target instanceof HTMLInputElement && multiPartTypes.includes(target.type),
      });
    };
    document.addEventListener("focusin", (event) => {
      const target = event.target;
      if (target instanceof Element && target !== document.body) record(target);
    });
    document.addEventListener(
      "focusout",
      () => {
        current = null;
      },
      true,
    );
    // WebKit on Linux focuses a segmented date field without firing focusin (it fires focus only).
    // After each press, a focused control the events missed is recorded from the page's own state.
    const reconcile = (): void => {
      const active = document.activeElement;
      if (active instanceof Element && active !== document.body && active !== current) {
        record(active);
      }
    };
    window.nutKeyboard = { labelOf, ringOf, visible, stops, reconcile };
  }, MIN_FOCUS_RING_PX);
}

/** Lists the tabbable controls and starts recording focus. Call once the page has settled. */
export async function armFocusRecorder(page: Page, linksTabbable: boolean): Promise<FocusPlan> {
  await installPageHelpers(page);
  return page.evaluate(
    ([controls, widgets, withLinks]) => {
      const helpers = window.nutKeyboard;
      if (helpers === undefined) throw new Error("the keyboard helpers are not installed");
      const { labelOf, visible } = helpers;
      const shown = [...document.querySelectorAll(controls)].filter(
        (element) => visible(element) && element.closest("[inert]") === null,
      );
      const reachable = shown.filter((element) => {
        const tabindex = element.getAttribute("tabindex");
        return !(tabindex !== null && Number(tabindex) < 0) && !element.matches(":disabled");
      });
      const tabbable = reachable.filter((element) => withLinks || !element.matches("a[href]"));
      return {
        expected: tabbable.map(labelOf),
        controlCount: reachable.length,
        mainControls: reachable.filter((element) => element.closest("main") !== null).map(labelOf),
        unreachableWidgets: [...document.querySelectorAll(widgets)]
          .filter((element) => visible(element) && !element.matches(controls))
          .map(labelOf),
        positiveTabindex: shown
          .filter((element) => Number(element.getAttribute("tabindex") ?? 0) > 0)
          .map(labelOf),
        firstLink: labelOf(document.querySelector("a[href]") ?? document.body),
      };
    },
    [TABBABLE_SELECTOR, WIDGET_SELECTOR, linksTabbable] as const,
  );
}

/** The focus changes recorded since `armFocusRecorder`. */
export async function recordedStops(page: Page): Promise<Stop[]> {
  const stops = await page.evaluate(() => {
    window.nutKeyboard?.reconcile();
    return window.nutKeyboard?.stops;
  });
  if (stops === undefined) throw new Error("the focus recorder is not armed");
  return stops;
}

/**
 * A native date field is one stop (one focusin) but takes several presses to cross: Chromium and
 * Firefox move Tab through its month, day and year parts (and a picker button), and the count
 * differs by engine. Six presses cover them with room to spare. Any other control moves focus on
 * the first press: one that swallows a Tab is reported (QLT-13), not absorbed.
 */
const MAX_PRESSES_ON_MULTI_PART_STOP = 6;

/**
 * Presses `key` until `count` more stops are recorded (a stop is a change of the focused control,
 * not a key press). The budget is per stop: one press, or up to `MAX_PRESSES_ON_MULTI_PART_STOP`
 * while focus sits on a native multi-part input. Throws, naming the control, when focus stays on
 * any other control or on one that is still there after the budget. Returns the stops recorded in
 * total so far.
 */
export async function pressTab(page: Page, count: number, key = "Tab"): Promise<Stop[]> {
  let stops = await recordedStops(page);
  for (let reached = 0; reached < count; reached += 1) {
    const before = stops.length;
    const held = stops.at(-1);
    const budget = held?.multiPart === true ? MAX_PRESSES_ON_MULTI_PART_STOP : 1;
    for (let press = 0; stops.length === before; press += 1) {
      if (press === budget) {
        throw new Error(
          `${key} did not move focus off "${held?.label ?? "the page"}" within ${String(budget)} press(es)`,
        );
      }
      await page.keyboard.press(key);
      stops = await recordedStops(page);
    }
  }
  return stops;
}

/** The structural rules that need no key press: skip link, no positive tabindex, no dead widget. */
export function expectKeyboardStructure(
  plan: FocusPlan,
  mainTabOrder: readonly string[] | undefined,
  linksTabbable: boolean,
): void {
  expect(plan.positiveTabindex, "no positive tabindex").toEqual([]);
  expect(plan.unreachableWidgets, "ARIA widgets that Tab cannot reach").toEqual([]);
  expect(plan.firstLink, "the skip link is the first link").toBe(SKIP_LINK_NAME);
  // WebKit skips links, so a page whose controls are all links has nothing for Tab to reach there.
  expect(plan.controlCount, "the page has controls to reach").toBeGreaterThan(0);
  if (linksTabbable) expect(plan.expected[0], "the skip link is first").toBe(SKIP_LINK_NAME);
  if (mainTabOrder !== undefined) {
    expect(plan.mainControls, "the controls inside <main>, in DOM order").toEqual(mainTabOrder);
  }
}

/**
 * Tabs through the page: the stops are exactly the plan (none skipped, none twice), each shows a
 * focus ring, one more Tab leaves the last control (to the browser, or round to the first), and
 * Shift+Tab walks back through the same controls.
 */
export async function expectKeyboardWalk(page: Page, plan: FocusPlan): Promise<void> {
  const forward = await pressTab(page, plan.expected.length);
  expect(
    forward.map((stop) => stop.label),
    "Tab reaches the controls in DOM order, none skipped, none twice",
  ).toEqual(plan.expected);
  expect(
    forward.filter((stop) => !stop.ring).map((stop) => stop.label),
    "every stop shows a focus ring",
  ).toEqual([]);

  const before = (await recordedStops(page)).length;
  const back = (await pressTab(page, plan.expected.length - 1, "Shift+Tab")).slice(before);
  expect(
    back.map((stop) => stop.label),
    "Shift+Tab walks back through the same controls",
  ).toEqual(plan.expected.slice(0, -1).reverse());

  await expectNoTrapAfterLast(page, plan);
}

/**
 * Forward to the last control, then one more Tab: focus must leave it, to the browser (the page
 * body) or round to the first control. A control that holds focus is a keyboard trap (WCAG 2.1.2).
 */
async function expectNoTrapAfterLast(page: Page, plan: FocusPlan): Promise<void> {
  if (plan.expected.length < 2) return;
  await pressTab(page, plan.expected.length - 1);
  const last = plan.expected[plan.expected.length - 1];
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => {
    const active = document.activeElement;
    return active === null || active === document.body
      ? ""
      : (window.nutKeyboard?.labelOf(active) ?? "");
  });
  expect(focused, "one more Tab after the last control leaves it").not.toBe(last);
  expect(["", plan.expected[0]], "and lands on the page, or on the first control").toContain(
    focused,
  );
}
