import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY } from "./theme-constants";
import { THEME_INIT_SCRIPT, ThemeInitScript } from "./theme-init-script";

interface PageState {
  readonly classes: ReadonlySet<string>;
  readonly colorScheme: string;
}

/** Runs the script against a stand-in for the page, so no browser is needed. */
function runScript(options: {
  readonly systemDark: boolean;
  readonly stored?: string | null;
  readonly storageThrows?: boolean;
}): PageState {
  const classes = new Set<string>(["stale"]);
  const root = {
    classList: {
      add: (name: string) => classes.add(name),
      remove: (...names: string[]) => {
        names.forEach((name) => classes.delete(name));
      },
    },
    style: { colorScheme: "" },
  };
  const reads: string[] = [];
  runInNewContext(THEME_INIT_SCRIPT, {
    document: { documentElement: root },
    matchMedia: (query: string) => ({ matches: query.includes("dark") && options.systemDark }),
    localStorage: {
      getItem: (key: string) => {
        reads.push(key);
        if (options.storageThrows === true) throw new Error("storage blocked");
        return options.stored ?? null;
      },
    },
  });
  expect(reads.every((key) => key === THEME_STORAGE_KEY)).toBe(true);
  return { classes, colorScheme: root.style.colorScheme };
}

describe("theme init script (NUT-14 AC-4, DEF-006)", () => {
  it("sets dark and color-scheme dark when the system is dark and nothing is stored", () => {
    const page = runScript({ systemDark: true });
    expect([...page.classes]).toEqual(["stale", "dark"]);
    expect(page.colorScheme).toBe("dark");
  });

  it("sets light when the system is light", () => {
    const page = runScript({ systemDark: false });
    expect(page.classes.has("light")).toBe(true);
    expect(page.classes.has("dark")).toBe(false);
    expect(page.colorScheme).toBe("light");
  });

  it("follows the system when the stored theme is system", () => {
    expect(runScript({ systemDark: true, stored: "system" }).classes.has("dark")).toBe(true);
  });

  it("lets a stored choice win over the system setting", () => {
    const light = runScript({ systemDark: true, stored: "light" });
    expect(light.classes.has("light")).toBe(true);
    expect(light.classes.has("dark")).toBe(false);
    expect(runScript({ systemDark: false, stored: "dark" }).colorScheme).toBe("dark");
  });

  it("falls back to the system setting when localStorage is blocked", () => {
    const page = runScript({ systemDark: true, storageThrows: true });
    expect(page.classes.has("dark")).toBe(true);
  });

  it("applies an unknown stored name as a class without a colour scheme, like next-themes", () => {
    const page = runScript({ systemDark: true, stored: "sepia" });
    expect(page.classes.has("sepia")).toBe(true);
    expect(page.colorScheme).toBe("");
  });

  it("renders one inline script that carries the nonce and the whole script text unescaped", () => {
    const html = renderToStaticMarkup(<ThemeInitScript nonce="abc123" />);
    expect(html.startsWith('<script nonce="abc123"')).toBe(true);
    expect(html).toContain(THEME_INIT_SCRIPT);
    expect(html).not.toContain("src=");
  });

  it("renders without a nonce attribute when the request has none", () => {
    expect(renderToStaticMarkup(<ThemeInitScript />)).not.toContain("nonce");
  });
});
