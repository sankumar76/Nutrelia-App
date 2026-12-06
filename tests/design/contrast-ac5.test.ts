import { describe, expect, it } from "vitest";
import { readText } from "../support/files";
import { composite, contrastRatio, mixSrgb, parseColor, type Rgba } from "./contrast";
import { GLOBALS_CSS, readThemeTokens, resolveToken, type ThemeTokens } from "./css-tokens";
import { TEXT, UI, colour, tokens } from "./token-oracle";

// NUT-14 AC-5: contrast of the UX section 8 pairs, in both themes.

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
  // Inverted toast (UX section 7, Toast look and Toast focus ring; QLT-01, QLT-02, QLT-11). The
  // toast's own ring (--brand-ink on --bg or --surface-solid) is the "focus ring" pair above.
  { name: "toast text", foreground: "--bg", background: "--text", minimum: TEXT },
  { name: "toast action and close ring", foreground: "--bg", background: "--text", minimum: UI },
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
    // Toast action hover: --bg at 16% over the toast surface --text; the action text is --bg.
    const toastHover = mixSrgb(read("--bg"), read("--text"), 0.16);
    measured.push({
      theme,
      label: "toast action text (hover): --bg on toast hover mix",
      ratio: contrastRatio(read("--bg"), toastHover, canvas),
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
    expect(measurements.length).toBe((PAIRS.length + 2) * 2);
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
