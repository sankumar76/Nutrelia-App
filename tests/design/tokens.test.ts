import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readJson, readText } from "../support/files";
import { composite, contrastRatio, mixSrgb, parseColor, type Rgba } from "./contrast";
import { GLOBALS_CSS, readThemeTokens, resolveToken, type ThemeTokens } from "./css-tokens";
import { findHexColours } from "./hex-scan";

// NUT-14: design tokens (AC-1), contrast of the UX section 8 pairs (AC-5) and "no hex colour
// outside globals.css" (AC-6). Expected values are typed in from UX spec section 7 and the
// approved wireframe `:root` block; they are the oracle the stylesheet is compared with.

const TEXT = 4.5;
const UI = 3;

/** [light, dark]; `null` for dark means "same as light, not redeclared in .dark". */
const EXPECTED: Readonly<Record<string, readonly [string, string | null]>> = {
  "--brand": ["#0f766e", "#2dd4bf"],
  "--brand-hover": ["#115e59", "#5eead4"],
  "--on-brand": ["#ffffff", "#042f2e"],
  "--brand-ink": ["#0f766e", "#2dd4bf"],
  "--logo-a": ["#0d9488", "#2dd4bf"],
  "--logo-b": ["#0f766e", "#14b8a6"],
  "--logo-ink": ["#ffffff", "#042f2e"],
  "--bg": ["#f6f8fb", "#0b1220"],
  "--surface": ["rgba(255, 255, 255, 0.8)", "rgba(19, 28, 46, 0.78)"],
  "--surface-solid": ["#ffffff", "#131c2e"],
  "--surface-2": ["#eef2f6", "#1b2740"],
  "--border": ["#d7dee7", "#2d3b55"],
  "--field-border": ["#64748b", "#7d8ca5"],
  "--text": ["#0f172a", "#f1f5f9"],
  "--text-2": ["#475569", "#b6c2d4"],
  "--success": ["#14703a", "#4ade80"],
  "--warning": ["#8a5a00", "#fbbf24"],
  "--error": ["#a8102a", "#f87171"],
  "--on-error": ["#ffffff", "#450a0a"],
  "--carbs": ["#2563eb", "#8ec5fc"],
  "--fat": ["#c2410c", "#fb923c"],
  "--protein": ["#3b1a85", "#8160f6"],
  "--fiber": ["#c026d3", "#f472d0"],
  "--calories": ["var(--brand)", null],
  "--nav-bg": ["#f1f5f9", "#0f172a"],
  "--nav-text": ["#1e293b", "#e2e8f0"],
  "--nav-muted": ["#526277", "#9aa8bd"],
  "--nav-active-bg": ["#d3efec", "#134e4a"],
  "--nav-active-text": ["#0b4a45", "#ccfbf1"],
  "--nav-bar": ["#0f766e", "#2dd4bf"],
  "--nav-cta-bg": ["#0f766e", "#2dd4bf"],
  "--nav-cta-text": ["#ffffff", "#042f2e"],
  "--nav-border": ["#d7dee7", "#2d3b55"],
  "--th-bg": ["#1e293b", "#26354f"],
  "--th-text": ["#f8fafc", null],
  "--th-line": ["#2dd4bf", null],
  "--band-bg": ["#e4f2f1", "#123a3a"],
  "--zebra": ["rgba(15, 23, 42, 0.035)", "rgba(255, 255, 255, 0.04)"],
  "--row-hover": ["rgba(15, 118, 110, 0.07)", "rgba(45, 212, 191, 0.1)"],
  "--foot-bg": ["#edf1f6", "#1b2740"],
  "--shadow": ["0 4px 24px rgba(15, 23, 42, 0.08)", "0 4px 24px rgba(0, 0, 0, 0.4)"],
  "--radius": ["12px", null],
  "--blur": ["blur(12px)", null],
  "--fs-h1": ["24px", null],
  "--fs-h2": ["18px", null],
  "--fs-body": ["14px", null],
  "--fs-small": ["12px", null],
  "--fw-regular": ["400", null],
  "--fw-semibold": ["600", null],
  "--fw-bold": ["700", null],
  "--s1": ["4px", null],
  "--s2": ["8px", null],
  "--s3": ["12px", null],
  "--s4": ["16px", null],
  "--s5": ["24px", null],
  "--s6": ["32px", null],
  "--s7": ["48px", null],
  "--s8": ["64px", null],
  "--tap": ["44px", null],
};

/** shadcn variable -> token it must alias (ADR-005, AC-1). */
const SHADCN_ALIASES: Readonly<Record<string, string>> = {
  "--primary": "var(--brand)",
  "--ring": "var(--brand-ink)",
  "--destructive": "var(--error)",
  "--destructive-foreground": "var(--on-error)",
  "--sidebar": "var(--nav-bg)",
  "--sidebar-foreground": "var(--nav-text)",
  "--sidebar-primary": "var(--nav-cta-bg)",
  "--sidebar-primary-foreground": "var(--nav-cta-text)",
  "--sidebar-accent": "var(--nav-active-bg)",
  "--sidebar-accent-foreground": "var(--nav-active-text)",
  "--sidebar-border": "var(--nav-border)",
  "--sidebar-ring": "var(--brand-ink)",
  "--background": "var(--bg)",
  "--foreground": "var(--text)",
  "--primary-foreground": "var(--on-brand)",
  "--muted-foreground": "var(--text-2)",
  "--input": "var(--field-border)",
};

/** Tokens removed by palette B; they must not come back (UX section 7). */
const REMOVED_TOKENS = [
  "--accent-green",
  "--accent-blue",
  "--nav-top",
  "--nav-bot",
  "--nav-fill",
  "--nav-fill-2",
  "--nav-outline",
  "--nav-divider",
  "--nav-hover",
];

const tokens = readThemeTokens();

function themeValue(theme: "light" | "dark", name: string): string {
  return resolveToken(tokens, theme, name);
}

function colour(theme: "light" | "dark", name: string): Rgba {
  return parseColor(themeValue(theme, name));
}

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
      // --tap is the one token that changes with the viewport (UX section 4.1, 768 px).
      const allowed =
        name === "--tap" ? [":root", "@media (min-width: 768px) > :root"] : [":root", ".dark"];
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

/** The UX section 8 pairs and the destructive pair. Each is checked in both themes. */
interface Pair {
  readonly name: string;
  readonly foreground: string;
  readonly background: string;
  readonly minimum: number;
}

const BACKGROUNDS = ["--bg", "--surface-solid", "--surface-2"] as const;
const STATUS = ["--success", "--warning", "--error"] as const;

const PAIRS: readonly Pair[] = [
  ...BACKGROUNDS.map((bg) => ({
    name: "body text",
    foreground: "--text",
    background: bg,
    minimum: TEXT,
  })),
  ...BACKGROUNDS.map((bg) => ({
    name: "secondary text",
    foreground: "--text-2",
    background: bg,
    minimum: TEXT,
  })),
  ...BACKGROUNDS.map((bg) => ({
    name: "link",
    foreground: "--brand-ink",
    background: bg,
    minimum: TEXT,
  })),
  ...BACKGROUNDS.map((bg) => ({
    name: "focus ring",
    foreground: "--brand-ink",
    background: bg,
    minimum: UI,
  })),
  ...["--bg", "--surface-solid"].map((bg) => ({
    name: "input border",
    foreground: "--field-border",
    background: bg,
    minimum: UI,
  })),
  { name: "primary button text", foreground: "--on-brand", background: "--brand", minimum: TEXT },
  {
    name: "primary button text (hover)",
    foreground: "--on-brand",
    background: "--brand-hover",
    minimum: TEXT,
  },
  {
    name: "destructive button text",
    foreground: "--on-error",
    background: "--error",
    minimum: TEXT,
  },
  { name: "table header", foreground: "--th-text", background: "--th-bg", minimum: TEXT },
  { name: "nav text", foreground: "--nav-text", background: "--nav-bg", minimum: TEXT },
  { name: "nav muted", foreground: "--nav-muted", background: "--nav-bg", minimum: TEXT },
  {
    name: "nav active",
    foreground: "--nav-active-text",
    background: "--nav-active-bg",
    minimum: TEXT,
  },
  {
    name: "nav call to action",
    foreground: "--nav-cta-text",
    background: "--nav-cta-bg",
    minimum: TEXT,
  },
  { name: "logo glyph", foreground: "--logo-ink", background: "--logo-a", minimum: UI },
  { name: "logo glyph", foreground: "--logo-ink", background: "--logo-b", minimum: UI },
  { name: "text on glass", foreground: "--text", background: "--surface", minimum: TEXT },
  // Status words on the page, on cards, on the Remaining row (--foot-bg) and, tightest, warning text
  // on the tinted meal band. Error and success text on --band-bg is not a designed pair (the band
  // carries meal names), so it is not asserted; in dark, --error on --band-bg is 4.49:1.
  ...STATUS.flatMap((status) =>
    ["--bg", "--surface-2", "--foot-bg"].map((bg) => ({
      name: "status words",
      foreground: status,
      background: bg,
      minimum: TEXT,
    })),
  ),
  {
    name: "warning on tinted band",
    foreground: "--warning",
    background: "--band-bg",
    minimum: TEXT,
  },
];

interface Measurement {
  readonly theme: "light" | "dark";
  readonly label: string;
  readonly ratio: number;
  readonly minimum: number;
}

/** Measures every pair against the tokens of one stylesheet. Throws on a missing token. */
function measurePairs(themeTokens: ThemeTokens): Measurement[] {
  return (["light", "dark"] as const).flatMap((theme) => {
    const canvas = parseColor(resolveToken(themeTokens, theme, "--bg"));
    const read = (name: string): Rgba => parseColor(resolveToken(themeTokens, theme, name));
    const measured: Measurement[] = PAIRS.map((pair) => ({
      theme,
      label: `${pair.name}: ${pair.foreground} on ${pair.background}`,
      ratio: contrastRatio(read(pair.foreground), read(pair.background), canvas),
      minimum: pair.minimum,
    }));
    // Destructive hover mixes --error with --on-error (12%), see button.tsx.
    const hover = mixSrgb(read("--error"), read("--on-error"), 0.88);
    measured.push({
      theme,
      label: "destructive button text (hover): --on-error on error hover mix",
      ratio: contrastRatio(read("--on-error"), hover, canvas),
      minimum: TEXT,
    });
    return measured;
  });
}

function failures(measurements: readonly Measurement[]): string[] {
  return measurements
    .filter((entry) => entry.ratio < entry.minimum)
    .map(
      (entry) =>
        `${entry.theme} ${entry.label} = ${entry.ratio.toFixed(2)} (needs ${String(entry.minimum)})`,
    );
}

describe("AC-5: token contrast (WCAG 2.2 AA)", () => {
  it("meets 4.5:1 for text and 3:1 for UI in light and dark, destructive pair included", () => {
    const measurements = measurePairs(tokens);
    // Guard against a vacuous pass: every pair is measured in both themes.
    expect(measurements.length).toBe((PAIRS.length + 1) * 2);
    expect(failures(measurements)).toEqual([]);
  });

  it("names the pair and theme when a dark token drops below the limit", () => {
    const css = readText(GLOBALS_CSS).replace("--text-2: #b6c2d4;", "--text-2: #2d3b55;");
    const broken = failures(measurePairs(readThemeTokens(css)));
    expect(broken.some((line) => line.startsWith("dark secondary text: --text-2 on --bg"))).toBe(
      true,
    );
    expect(broken.some((line) => line.startsWith("light "))).toBe(false);
  });

  it("fails when the light input border is too pale", () => {
    const css = readText(GLOBALS_CSS).replace(
      "--field-border: #64748b;",
      "--field-border: #cbd5e1;",
    );
    expect(failures(measurePairs(readThemeTokens(css)))).toEqual(
      expect.arrayContaining([expect.stringContaining("light input border: --field-border")]),
    );
  });

  it("fails loudly when a referenced token is missing", () => {
    const css = readText(GLOBALS_CSS).replace("--on-error: #ffffff;", "");
    expect(() => measurePairs(readThemeTokens(css))).toThrow(/--on-error/);
  });

  it("composites translucent surfaces over the page background", () => {
    const glass = composite(colour("light", "--surface"), colour("light", "--bg"));
    expect(Math.round(glass.r)).toBeGreaterThan(245);
  });

  it("would have caught shadcn's white text on the dark destructive fill", () => {
    const white = parseColor("#ffffff");
    const ratio = contrastRatio(white, colour("dark", "--error"), colour("dark", "--bg"));
    expect(ratio).toBeLessThan(TEXT);
  });
});

function collectSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return name === "generated" ? [] : collectSourceFiles(path);
    return /\.(?:ts|tsx|css|mdx|js|mjs)$/.test(name) ? [path] : [];
  });
}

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
