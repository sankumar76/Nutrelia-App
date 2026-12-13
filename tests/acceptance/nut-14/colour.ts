// QA's own colour maths (WCAG 2.x relative luminance), independent of tests/design/contrast.ts.
// Pure and dependency free, so both Vitest and the Playwright specs import it.

export interface Rgba {
  /** 0 to 255 */
  readonly r: number;
  readonly g: number;
  readonly b: number;
  /** 0 to 1 */
  readonly a: number;
}

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function channel(text: string): number {
  const value = text.endsWith("%")
    ? (Number.parseFloat(text) / 100) * 255
    : Number.parseFloat(text);
  if (Number.isNaN(value)) throw new Error(`bad colour channel "${text}"`);
  return value;
}

function alphaOf(text: string | undefined): number {
  if (text === undefined || text === "") return 1;
  const value = text.endsWith("%") ? Number.parseFloat(text) / 100 : Number.parseFloat(text);
  if (Number.isNaN(value)) throw new Error(`bad alpha "${text}"`);
  return value;
}

/**
 * Parses `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()` (comma or space syntax) and
 * `color(srgb r g b / a)` (what browsers return for `color-mix(in srgb, ...)`).
 */
export function parseColour(input: string): Rgba {
  const text = input.trim();
  const hex = HEX.exec(text);
  if (hex?.[1] !== undefined) {
    let digits = hex[1];
    // Short form: #abc is #aabbcc, #abcd is #aabbccdd.
    if (digits.length <= 4) digits = digits.replaceAll(/./g, "$&$&");
    const pair = (index: number): number => Number.parseInt(digits.slice(index, index + 2), 16);
    return { r: pair(0), g: pair(2), b: pair(4), a: digits.length === 8 ? pair(6) / 255 : 1 };
  }
  const fn = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (fn?.[1] !== undefined) {
    const parts = fn[1].split(/[\s,/]+/).filter((part) => part !== "");
    const [r, g, b, a] = parts;
    if (r === undefined || g === undefined || b === undefined)
      throw new Error(`bad colour "${text}"`);
    return { r: channel(r), g: channel(g), b: channel(b), a: alphaOf(a) };
  }
  const srgb = /^color\(srgb\s+([^)]+)\)$/i.exec(text);
  if (srgb?.[1] !== undefined) {
    const parts = srgb[1].split(/[\s/]+/).filter((part) => part !== "");
    const [r, g, b, a] = parts;
    if (r === undefined || g === undefined || b === undefined)
      throw new Error(`bad colour "${text}"`);
    return {
      r: Number.parseFloat(r) * 255,
      g: Number.parseFloat(g) * 255,
      b: Number.parseFloat(b) * 255,
      a: alphaOf(a),
    };
  }
  throw new Error(`unsupported colour "${text}"`);
}

/** `top` painted over an opaque `under`. */
export function over(top: Rgba, under: Rgba): Rgba {
  const a = top.a;
  return {
    r: top.r * a + under.r * (1 - a),
    g: top.g * a + under.g * (1 - a),
    b: top.b * a + under.b * (1 - a),
    a: 1,
  };
}

function linear(value: number): number {
  const s = value / 255;
  return s <= 0.039_28 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(colour: Rgba): number {
  return 0.2126 * linear(colour.r) + 0.7152 * linear(colour.g) + 0.0722 * linear(colour.b);
}

/**
 * WCAG contrast ratio of `fg` on `bg`. A translucent `bg` is first painted over `canvas`, then a
 * translucent `fg` over that result. `canvas` must be opaque.
 */
export function contrast(fg: Rgba, bg: Rgba, canvas: Rgba): number {
  const flatBg = over(bg, canvas);
  const flatFg = over(fg, flatBg);
  const [hi, lo] = [luminance(flatFg), luminance(flatBg)].sort((x, y) => y - x);
  if (hi === undefined || lo === undefined) throw new Error("unreachable");
  return (hi + 0.05) / (lo + 0.05);
}

export const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

/** True when two colours are equal within `tolerance` per channel (and 0.02 alpha). */
export function sameColour(left: Rgba, right: Rgba, tolerance = 1): boolean {
  return (
    Math.abs(left.r - right.r) <= tolerance &&
    Math.abs(left.g - right.g) <= tolerance &&
    Math.abs(left.b - right.b) <= tolerance &&
    Math.abs(left.a - right.a) <= 0.02
  );
}
