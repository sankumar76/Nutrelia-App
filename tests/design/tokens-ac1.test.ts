import { describe, expect, it } from "vitest";
import { readText } from "../support/files";
import { GLOBALS_CSS } from "./css-tokens";
import { EXPECTED, REMOVED_TOKENS, SHADCN_ALIASES, themeValue, tokens } from "./token-oracle";

describe("AC-1: design tokens in globals.css", () => {
  it("defines every UX token with the approved light and dark value", () => {
    const wrong: string[] = [];
    for (const [name, [light, dark]] of Object.entries(EXPECTED)) {
      if (tokens.light.get(name) !== light)
        wrong.push(`${name} light: ${tokens.light.get(name) ?? "missing"} (expected ${light})`);
      const darkValue = tokens.dark.get(name);
      if (dark === null ? darkValue !== undefined : darkValue !== dark)
        wrong.push(
          `${name} dark: ${darkValue ?? "missing"} (expected ${dark ?? "not redeclared"})`,
        );
    }
    expect(wrong).toEqual([]);
  });

  it("declares each token once in :root and at most once in .dark, nowhere else", () => {
    const stray: string[] = [];
    for (const name of Object.keys(EXPECTED)) {
      const paths = tokens.occurrences.get(name) ?? [];
      // --tap, --fs-input and --field-py are the tokens that change with the viewport (UX sections
      // 4.1 and 4.6: 768 px; the two field tokens also on a short touch screen, 4.6.1). Nothing else may.
      const allowed =
        name === "--tap"
          ? [":root", "@media (min-width: 768px) > :root"]
          : name === "--fs-input"
            ? [
                ":root",
                "@media (min-width: 768px) > :root",
                "@media (pointer: coarse) and (max-height: 500px) and (max-width: 1023px) > :root",
              ]
            : name === "--field-py"
              ? [
                  ":root",
                  "@media (pointer: coarse) and (max-height: 500px) and (max-width: 1023px) > :root",
                ]
              : [":root", ".dark"];
      for (const path of paths) if (!allowed.includes(path)) stray.push(`${name} in ${path}`);
      if (paths.filter((path) => path === ":root").length !== 1)
        stray.push(`${name} not once in :root`);
      if (paths.filter((path) => path === ".dark").length > 1) stray.push(`${name} twice in .dark`);
    }
    expect(stray).toEqual([]);
  });

  it("switches --tap from 44 px (phone) to 40 px from 768 px", () => {
    const css = readText(GLOBALS_CSS);
    expect(css).toMatch(/@media \(min-width: 768px\)\s*\{\s*:root\s*\{\s*--tap: 40px;/);
  });

  it("maps the shadcn variables to the UX tokens", () => {
    const wrong = Object.entries(SHADCN_ALIASES)
      .filter(([name, target]) => tokens.light.get(name) !== target)
      .map(
        ([name, target]) =>
          `${name} should be ${target}, is ${tokens.light.get(name) ?? "missing"}`,
      );
    expect(wrong).toEqual([]);
    expect(themeValue("light", "--radius")).toBe("12px");
  });

  it("keeps Tailwind theme entries as aliases, never second literal values", () => {
    const css = readText(GLOBALS_CSS);
    const themeBlock = /@theme inline\s*\{([\s\S]*?)\n\}/.exec(css)?.[1];
    expect(themeBlock).toBeDefined();
    const literalColours = (themeBlock ?? "")
      .split("\n")
      .filter((line) => /^\s*--color-[\w-]+:/.test(line) && !/var\(--[\w-]+\)\s*;/.test(line));
    expect(literalColours).toEqual([]);
  });

  it("does not bring back the tokens palette B removed", () => {
    const css = readText(GLOBALS_CSS);
    expect(REMOVED_TOKENS.filter((name) => css.includes(`${name}:`))).toEqual([]);
  });

  it("sets the shadcn dark variant on the .dark class", () => {
    expect(readText(GLOBALS_CSS)).toContain("@custom-variant dark (&:where(.dark, .dark *));");
  });
});
