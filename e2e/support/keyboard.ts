import type { Page } from "@playwright/test";

// Keyboard helpers (NUT-16 AC-4). `armFocusRecorder` lists what the page offers to Tab (from the DOM)
// and starts recording every focus change; the spec then presses Tab and compares the two. All
// measuring runs inside the page, so it sees exactly what the browser focused.

export const SKIP_LINK_NAME = "Skip to main content";

export interface Stop {
  /** aria-label, else the label of a form control, else the visible text. */
  readonly label: string;
  /** Whether a focus ring shows: an outline of at least 2 px, or a box shadow. */
  readonly ring: boolean;
  /** Whether the control is inside `<main>` (the page's own content, after the skip link and shell). */
  readonly inMain: boolean;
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
  /** The label of the first link in the document (the skip link must be it). */
  readonly firstLink: string;
}

const RECORDER_KEY = "__nutFocusStops";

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

/** Lists the tabbable controls and starts recording focus. Call once the page has settled. */
export async function armFocusRecorder(page: Page, linksTabbable: boolean): Promise<FocusPlan> {
  return page.evaluate(
    ([key, withLinks]) => {
      const labelOf = (element: Element): string => {
        const aria = element.getAttribute("aria-label");
        if (aria !== null && aria.trim() !== "") return aria.trim();
        if (
          element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement ||
          element instanceof HTMLTextAreaElement
        ) {
          const text = element.labels?.[0]?.textContent.trim();
          if (text !== undefined && text !== "") return text;
        }
        return element.textContent.trim();
      };
      const visible = (element: Element): boolean =>
        element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
      const naturally =
        'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]';
      const candidates = [...document.querySelectorAll(naturally)].filter(
        (element) => visible(element) && element.closest("[inert]") === null,
      );
      const reachable = candidates.filter((element) => {
        const tabindex = element.getAttribute("tabindex");
        return !(tabindex !== null && Number(tabindex) < 0) && !element.matches(":disabled");
      });
      const tabbable = reachable.filter((element) => withLinks || !element.matches("a[href]"));
      const ringOf = (element: Element): boolean => {
        const style = getComputedStyle(element);
        const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
        return outline || style.boxShadow !== "none";
      };
      Reflect.set(window, key, []);
      document.addEventListener("focusin", (event) => {
        const target = event.target;
        if (!(target instanceof Element) || target === document.body) return;
        const stops: unknown = Reflect.get(window, key);
        if (Array.isArray(stops)) {
          stops.push({
            label: labelOf(target),
            ring: ringOf(target),
            inMain: target.closest("main") !== null,
          });
        }
      });
      return {
        expected: tabbable.map(labelOf),
        controlCount: reachable.length,
        mainControls: reachable.filter((element) => element.closest("main") !== null).map(labelOf),
        positiveTabindex: candidates
          .filter((element) => Number(element.getAttribute("tabindex") ?? 0) > 0)
          .map(labelOf),
        firstLink: labelOf(document.querySelector("a[href]") ?? document.body),
      };
    },
    [RECORDER_KEY, linksTabbable] as const,
  );
}

/** The focus changes recorded since `armFocusRecorder`. */
export async function recordedStops(page: Page): Promise<Stop[]> {
  const stops: unknown = await page.evaluate(
    (key): unknown => Reflect.get(window, key),
    RECORDER_KEY,
  );
  if (!Array.isArray(stops)) throw new Error("the focus recorder is not armed");
  return stops.flatMap((stop: unknown) => {
    if (typeof stop !== "object" || stop === null) return [];
    const label: unknown = Reflect.get(stop, "label");
    const ring: unknown = Reflect.get(stop, "ring");
    const inMain: unknown = Reflect.get(stop, "inMain");
    return typeof label === "string" && typeof ring === "boolean" && typeof inMain === "boolean"
      ? [{ label, ring, inMain }]
      : [];
  });
}
