import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readJson } from "../support/files";
import { GLOBALS_CSS } from "./css-tokens";
import { findHexColours } from "./hex-scan";
import { collectSourceFiles } from "./source-files";

describe("AC-6: no hex colour outside globals.css", () => {
  it.each([
    ["3 digits", 'const c = "#fff";'],
    ["3 digits upper", 'const c = "#FFF";'],
    ["4 digits", 'const c = "#ffff";'],
    ["6 digits", 'const c = "#ffffff";'],
    ["6 digits upper", 'const c = "#0F766E";'],
    ["8 digits", 'const c = "#ffffff80";'],
    ["tailwind arbitrary value", '<div className="dark:bg-[#0b1220]" />'],
    ["svg fill", '<rect fill="#0d9488" />'],
  ])("flags a %s colour literal", (_label, source) => {
    expect(findHexColours(source)).toHaveLength(1);
  });

  it("names the line of the literal", () => {
    expect(findHexColours('const a = 1;\nconst b = "#fff";\n')).toEqual([
      { line: 2, text: "#fff" },
    ]);
  });

  it.each([
    ["an anchor with a hyphen", '<a href="#add-food">'],
    ["a longer anchor", '<a href="#accessibility">'],
    ["a main-content anchor", '<a href="#main-content">'],
    ["an HTML entity", "It&#39;s fine &#x27;"],
    ["an svg url reference", '<rect fill="url(#a1b2)" />'],
    ["an issue-style reference of two digits", "// see #13"],
    ["a CSS custom property reference", "color: var(--brand);"],
  ])("does not flag %s", (_label, source) => {
    expect(findHexColours(source)).toEqual([]);
  });

  it("finds no hex colour in the real code base", () => {
    const srcRoot = resolve(ROOT, "src");
    const files = collectSourceFiles(srcRoot)
      .map((path) => relative(ROOT, path).replaceAll("\\", "/"))
      .filter((path) => path !== GLOBALS_CSS);
    const rootConfigs = [
      "postcss.config.mjs",
      "next.config.ts",
      "eslint.config.mjs",
      "vitest.config.ts",
      "playwright.config.ts",
    ];

    // The scan must not pass because it looked at nothing.
    expect(files.length).toBeGreaterThan(20);
    expect(files).toContain("src/components/ui/button.tsx");
    expect(files).toContain("src/components/common/logo.tsx");

    const hits = [...files, ...rootConfigs].flatMap((path) =>
      findHexColours(readFileSync(resolve(ROOT, path), "utf8")).map(
        (hit) => `${path}:${String(hit.line)} ${hit.text}`,
      ),
    );
    expect(hits).toEqual([]);
  });

  it("keeps components.json free of a second token source", () => {
    const config = readJson("components.json");
    expect(JSON.stringify(config)).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
