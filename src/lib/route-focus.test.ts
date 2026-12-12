import { describe, expect, it, vi } from "vitest";
import { focusHeadingAfterRouteChange, type HeadingRoot } from "./route-focus";

// NUT-15 AC-7 / QLT-03: "on route change focus moves to the page H1". The component keeps the
// path it last saw in a ref that starts as the first path, so the first load is "same path".

function pageWith(heading: { focus: () => void } | null): {
  root: HeadingRoot;
  lookups: string[];
} {
  const lookups: string[] = [];
  return {
    lookups,
    root: {
      querySelector: (selector) => {
        lookups.push(selector);
        return heading;
      },
    },
  };
}

describe("focusHeadingAfterRouteChange", () => {
  it("focuses the H1 when the path changes", () => {
    const focus = vi.fn();
    const { root, lookups } = pageWith({ focus });
    expect(focusHeadingAfterRouteChange("/diary/2026-11-18", "/diary/not-a-date", root)).toBe(true);
    expect(focus).toHaveBeenCalledOnce();
    expect(lookups).toEqual(["h1"]);
  });

  it("does nothing on the first load, when the path is the one it started with", () => {
    const focus = vi.fn();
    const { root, lookups } = pageWith({ focus });
    expect(focusHeadingAfterRouteChange("/diary/2026-11-18", "/diary/2026-11-18", root)).toBe(
      false,
    );
    expect(focus).not.toHaveBeenCalled();
    expect(lookups).toEqual([]);
  });

  it("does nothing when only the query or hash changes (the pathname stays the same)", () => {
    const focus = vi.fn();
    const { root } = pageWith({ focus });
    expect(focusHeadingAfterRouteChange("/diary", "/diary", root)).toBe(false);
    expect(focus).not.toHaveBeenCalled();
  });

  it("does nothing, and does not throw, when the new page has no H1", () => {
    const { root } = pageWith(null);
    expect(focusHeadingAfterRouteChange("/diary", "/elsewhere", root)).toBe(false);
  });
});
