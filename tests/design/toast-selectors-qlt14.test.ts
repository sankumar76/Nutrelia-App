import { describe, expect, it } from "vitest";
import { readText } from "../support/files";
import { GLOBALS_CSS, parseBlocks } from "./css-tokens";

// QLT-14: Sonner writes data-styled="false" for toast.custom() and unstyled toasts, so a selector
// that matches the bare attribute would restyle toasts that opted out. The behavioural case is in
// e2e/nut-14-toast.spec.ts; this scan keeps a new rule from bringing the presence selector back.
describe("toast look selectors (NUT-14 QLT-14)", () => {
  const toastRules = parseBlocks(readText(GLOBALS_CSS)).filter((block) =>
    block.selector.includes("[data-sonner-toast]"),
  );

  it("finds the toast-look rules (the scan is not vacuous)", () => {
    expect(
      toastRules.filter((block) => block.selector.includes('[data-styled="true"]')).length,
    ).toBeGreaterThanOrEqual(5);
  });

  it("matches data-styled by value, never by presence", () => {
    const presence = toastRules
      .map((block) => block.selector)
      .filter((selector) => /\[data-styled(?:\]|\s)/.test(selector));
    expect(presence).toEqual([]);
  });
});
