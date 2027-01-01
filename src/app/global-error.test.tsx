import type * as ReactModule from "react";
import type { ComponentProps, ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import copy from "@/messages/error-page.en.json";

// NUT-153 AC-8: the global error page, verified by rendering it.

const { buttons, system } = vi.hoisted(() => ({
  buttons: [] as ComponentProps<"button">[],
  system: { dark: false },
}));

vi.mock("@/components/ui/button", () => ({
  Button: (props: ComponentProps<"button">) => {
    buttons.push(props);
    return <button {...props} />;
  },
}));
// A static render uses the server snapshot; this runs the browser one, as after hydration.
vi.mock("react", async (original) => ({
  ...(await original<typeof ReactModule>()),
  useSyncExternalStore: (
    subscribe: (onChange: () => void) => () => void,
    getSnapshot: () => boolean,
  ) => {
    subscribe(() => undefined)();
    return getSnapshot();
  },
}));

const { default: GlobalError } = await import("./global-error");

const reload = vi.fn();
const removeEventListener = vi.fn();

function render(): string {
  buttons.length = 0;
  vi.stubGlobal("window", {
    location: { reload },
    matchMedia: () => ({
      matches: system.dark,
      addEventListener: () => undefined,
      removeEventListener,
    }),
  });
  // Next.js passes the error and a digest; the page declares no props and must show neither.
  const Page: ComponentType<{ readonly error: Error }> = GlobalError;
  const error = Object.assign(new Error("SECRET-PROBE-91"), { digest: "d1g3st9" });
  return renderToStaticMarkup(<Page error={error} />);
}

afterEach(() => {
  vi.unstubAllGlobals();
  system.dark = false;
});

describe("global error page (AC-8)", () => {
  it("is its own document with the four strings, one H1 and one main", () => {
    const html = render();
    expect(html).toMatch(/^<html lang="en"/);
    expect(html).toContain("<body");
    expect(html).toContain(`<title>${copy.documentTitle}</title>`);
    for (const value of [copy.title, copy.body, copy.retry]) expect(html).toContain(value);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<main/g)).toHaveLength(1);
  });

  it("shows no message, digest, status code or request ID", () => {
    const html = render();
    expect(html).not.toContain("SECRET-PROBE");
    expect(html).not.toContain("d1g3st9");
    expect(html).not.toMatch(/digest|request.?id|stack|\b500\b/i);
    expect(html.replaceAll(/<[^>]*>/g, " ")).not.toMatch(/\d{3,}/);
  });

  it("has one native Try again button that reloads the page", () => {
    const html = render();
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.type).toBe("button");
    expect(buttons[0]?.autoFocus).toBeUndefined();
    expect(reload).not.toHaveBeenCalled();
    buttons[0]?.onClick?.({} as never);
    expect(reload).toHaveBeenCalledOnce();
  });

  it.each([
    [true, true],
    [false, false],
  ])("follows the system colour scheme (dark=%s)", (systemDark, classed) => {
    system.dark = systemDark;
    const html = render();
    expect(/<html[^>]*class="[^"]*\bdark\b/.test(html)).toBe(classed);
    expect(removeEventListener).toHaveBeenCalled();
  });
});
