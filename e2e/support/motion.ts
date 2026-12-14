import type { Page } from "@playwright/test";

// The reduced-motion reader (NUT-16 AC-5, UX section 8 "Motion"). Strict reading of "0 or none":
// under `prefers-reduced-motion: reduce` every element and its ::before and ::after must compute
// `animation-name: none` (or every animation duration 0s) and `transition-property: none` (or every
// transition duration 0s), and `<html>` must compute `scroll-behavior: auto`. The "0.01ms" idiom is
// not accepted: a duration above 0 is reported, never tolerated. There is no exemption for spinners.

/** An element's name lists at most this many of its classes. */
const MAX_CLASSES_IN_NAME = 2;
/** The report lists at most this many offenders, so one broken stylesheet cannot flood it. */
const MAX_OFFENDERS_LISTED = 20;

export interface MotionReport {
  /** Whether the browser reports `prefers-reduced-motion: reduce` (the emulation took effect). */
  readonly reduceMatches: boolean;
  /** `element::pseudo animation|transition: value` for each thing that would move. */
  readonly offenders: readonly string[];
  readonly scrollBehavior: string;
  /** Web animations running or pending right now (`document.getAnimations()`). */
  readonly running: number;
}

/** Reads the whole page as it is now. Works with the preference on or off. */
export async function readMotion(page: Page): Promise<MotionReport> {
  return page.evaluate(
    ([maxClasses, maxOffenders]) => {
      const isZero = (list: string): boolean =>
        list.split(",").every((item) => {
          const value = item.trim();
          return parseFloat(value) * (value.endsWith("ms") ? 0.001 : 1) === 0;
        });
      const nameOf = (element: Element): string => {
        const classes = [...element.classList].slice(0, maxClasses).map((name) => `.${name}`);
        return `${element.tagName.toLowerCase()}${element.id === "" ? "" : `#${element.id}`}${classes.join("")}`;
      };
      const offenders: string[] = [];
      for (const element of document.querySelectorAll("*")) {
        for (const pseudo of [null, "::before", "::after"] as const) {
          const style = getComputedStyle(element, pseudo);
          const where = `${nameOf(element)}${pseudo ?? ""}`;
          if (style.animationName !== "none" && !isZero(style.animationDuration)) {
            offenders.push(`${where} animation: ${style.animationName} ${style.animationDuration}`);
          }
          if (style.transitionProperty !== "none" && !isZero(style.transitionDuration)) {
            offenders.push(`${where} transition: ${style.transitionDuration}`);
          }
        }
      }
      return {
        reduceMatches: matchMedia("(prefers-reduced-motion: reduce)").matches,
        offenders: offenders.slice(0, maxOffenders),
        scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
        running: document.getAnimations().length,
      };
    },
    [MAX_CLASSES_IN_NAME, MAX_OFFENDERS_LISTED] as const,
  );
}
