import { describe, expect, it } from "vitest";
import { contrast, over, parseColour, type Rgba } from "./colour";
import { readGlobals, readTokens, resolve, type Tokens } from "./css";
import { PAIRS, type ContrastPair, type ThemeName } from "./ux-tokens";

// NUT-14 AC-5 (token contrast), test cases AC5-01, AC5-03, plus the rendered-state pairs that the
// AC says are in scope (destructive, hover states, toast per UX 0.7.2). QA's own WCAG calculator
// (colour.ts) runs against the built globals.css, never against QA's expected table.

const THEMES: readonly ThemeName[] = ["light", "dark"];

function colourOf(tokens: Tokens, theme: ThemeName, name: string): Rgba {
  return parseColour(resolve(tokens, theme, name));
}

function ratioOf(tokens: Tokens, theme: ThemeName, pair: ContrastPair): number {
  const under =
    pair.under === undefined
      ? colourOf(tokens, theme, "--bg")
      : colourOf(tokens, theme, pair.under);
  const canvas = over(under, colourOf(tokens, theme, "--bg"));
  return contrast(colourOf(tokens, theme, pair.fg), colourOf(tokens, theme, pair.bg), canvas);
}

function failures(tokens: Tokens): string[] {
  return THEMES.flatMap((theme) =>
    PAIRS.flatMap((pair) => {
      const ratio = ratioOf(tokens, theme, pair);
      return ratio >= pair.min
        ? []
        : [
            `${pair.id} (${pair.fg} on ${pair.bg}) in ${theme}: ${ratio.toFixed(2)} < ${String(pair.min)}`,
          ];
    }),
  );
}

const tokens = readTokens(readGlobals());

describe("AC-5: the calculator is right", () => {
  it("AC5-01 reproduces known WCAG values", () => {
    const black: Rgba = { r: 0, g: 0, b: 0, a: 1 };
    const white: Rgba = { r: 255, g: 255, b: 255, a: 1 };
    expect(contrast(black, white, white)).toBeCloseTo(21, 5);
    expect(contrast(white, white, white)).toBeCloseTo(1, 5);
    // #767676 on white is the textbook AA boundary: 4.54:1.
    expect(contrast(parseColour("#767676"), white, white)).toBeCloseTo(4.54, 2);
    // Translucent foreground is composited over its background.
    expect(contrast({ ...black, a: 0.5 }, white, white)).toBeCloseTo(
      contrast(parseColour("#808080"), white, white),
      1,
    );
  });

  it("AC5-01 parses the colour syntaxes browsers return", () => {
    expect(parseColour("rgb(15, 118, 110)")).toEqual({ r: 15, g: 118, b: 110, a: 1 });
    expect(parseColour("rgba(15, 23, 42, 0.08)").a).toBeCloseTo(0.08);
    expect(parseColour("rgb(15 118 110 / 50%)").a).toBeCloseTo(0.5);
    const mixed = parseColour("color(srgb 0.5 0.25 1 / 0.16)");
    expect([Math.round(mixed.r), Math.round(mixed.g), Math.round(mixed.b)]).toEqual([128, 64, 255]);
    expect(() => parseColour("not-a-colour")).toThrow();
  });
});

describe("AC-5: every UX section 8 pair, the destructive pair and the toast pairs, both themes", () => {
  it("AC5-01 all pairs meet 4.5:1 (text) or 3:1 (UI, graphics) in light and dark", () => {
    expect(failures(tokens)).toEqual([]);
  });

  it("AC5-03 the pair list is not empty and every referenced token resolves", () => {
    expect(PAIRS.length).toBeGreaterThanOrEqual(35);
    for (const theme of THEMES)
      for (const pair of PAIRS) expect(ratioOf(tokens, theme, pair)).toBeGreaterThan(1);
  });

  it("AC5-03 a missing token fails loudly instead of passing on undefined", () => {
    const without = readTokens(readGlobals().replace(/--on-error:\s*#ffffff;/, ""));
    expect(() =>
      ratioOf(without, "light", { id: "x", fg: "--on-error", bg: "--error", min: 4.5 }),
    ).toThrow(/--on-error/);
  });

  it("AC5-01 sensitivity: a weakened dark secondary text colour is reported", () => {
    const mutated = readTokens(readGlobals().replace("--text-2: #b6c2d4;", "--text-2: #55627a;"));
    expect(
      failures(mutated).some((entry) => entry.includes("secondary text") && entry.includes("dark")),
    ).toBe(true);
  });

  it("AC5-01 sensitivity: a pale light input border is reported (about 1.4:1)", () => {
    const mutated = readTokens(
      readGlobals().replace("--field-border: #64748b;", "--field-border: #cbd5e1;"),
    );
    expect(
      failures(mutated).some((entry) => entry.includes("input border") && entry.includes("light")),
    ).toBe(true);
  });

  it("AC5-01 sensitivity: a dark-only break is reported even when light stays valid", () => {
    const mutated = readTokens(
      readGlobals().replace("--on-error: #450a0a;", "--on-error: #ffffff;"),
    );
    const reported = failures(mutated);
    expect(reported.some((entry) => entry.includes("destructive") && entry.includes("dark"))).toBe(
      true,
    );
    expect(reported.some((entry) => entry.includes("destructive") && entry.includes("light"))).toBe(
      false,
    );
  });
});

describe("AC-5: rendered states derived from tokens (NFR-05; AC says a failing rendered state is a defect)", () => {
  it("AC5-04 the destructive button hover blend keeps 4.5:1 for --on-error text", () => {
    for (const theme of THEMES) {
      const error = colourOf(tokens, theme, "--error");
      const onError = colourOf(tokens, theme, "--on-error");
      const hover: Rgba = {
        r: error.r * 0.88 + onError.r * 0.12,
        g: error.g * 0.88 + onError.g * 0.12,
        b: error.b * 0.88 + onError.b * 0.12,
        a: 1,
      };
      expect(contrast(onError, hover, hover), theme).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("AC5-04 outline and ghost hover (--surface-2 behind --brand-ink text) keep 4.5:1", () => {
    for (const theme of THEMES) {
      const surface2 = colourOf(tokens, theme, "--surface-2");
      expect(
        contrast(colourOf(tokens, theme, "--brand-ink"), surface2, surface2),
        theme,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("UX 0.7.2 toast: the action hover (--bg at 16% over the toast surface) keeps 4.5:1 for --bg text", () => {
    for (const theme of THEMES) {
      const surface = colourOf(tokens, theme, "--text");
      const text = colourOf(tokens, theme, "--bg");
      const hover = over({ ...text, a: 0.16 }, surface);
      expect(contrast(text, hover, hover), theme).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("UX 0.7.2 toast: the ring colour rules hold (brand-ink only on the toast, --bg on its buttons)", () => {
    for (const theme of THEMES) {
      const surface = colourOf(tokens, theme, "--text");
      const bg = colourOf(tokens, theme, "--bg");
      const brandInk = colourOf(tokens, theme, "--brand-ink");
      // The spec's reason for the exception: --brand-ink on the toast surface is too weak in dark.
      expect(
        contrast(bg, surface, surface),
        `--bg ring on the toast surface, ${theme}`,
      ).toBeGreaterThanOrEqual(3);
      if (theme === "dark")
        expect(
          contrast(brandInk, surface, surface),
          "brand-ink on the toast surface, dark",
        ).toBeLessThan(3);
    }
  });
});
