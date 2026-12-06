// WCAG 2.x relative luminance and contrast ratio, shared by the token test and the e2e specs.
// Colours are sRGB with an optional alpha; an alpha colour is composited over a background first.

export interface Rgba {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNCTIONAL =
  /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i;

function parseAlpha(raw: string | undefined): number {
  if (raw === undefined) return 1;
  return raw.endsWith("%") ? Number.parseFloat(raw) / 100 : Number.parseFloat(raw);
}

/** Parses `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `rgba()`. Throws on anything else. */
export function parseColor(value: string): Rgba {
  const text = value.trim();
  const hex = HEX.exec(text);
  if (hex?.[1] !== undefined) {
    const digits = hex[1].length <= 4 ? hex[1].replaceAll(/./g, (digit) => digit + digit) : hex[1];
    const channel = (index: number): number => Number.parseInt(digits.slice(index, index + 2), 16);
    return {
      r: channel(0),
      g: channel(2),
      b: channel(4),
      a: digits.length === 8 ? channel(6) / 255 : 1,
    };
  }
  const functional = FUNCTIONAL.exec(text);
  if (functional?.[1] !== undefined && functional[2] !== undefined && functional[3] !== undefined) {
    return {
      r: Number.parseFloat(functional[1]),
      g: Number.parseFloat(functional[2]),
      b: Number.parseFloat(functional[3]),
      a: parseAlpha(functional[4]),
    };
  }
  throw new Error(`cannot parse colour "${value}"`);
}

/** Composites `top` over an opaque `bottom`. */
export function composite(top: Rgba, bottom: Rgba): Rgba {
  const mix = (front: number, back: number): number => front * top.a + back * (1 - top.a);
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a: 1 };
}

/** Mixes two colours in sRGB, `share` (0..1) being the weight of `first` (CSS color-mix in srgb). */
export function mixSrgb(first: Rgba, second: Rgba, share: number): Rgba {
  const mix = (a: number, b: number): number => a * share + b * (1 - share);
  return { r: mix(first.r, second.r), g: mix(first.g, second.g), b: mix(first.b, second.b), a: 1 };
}

function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.039_28 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function luminance(colour: Rgba): number {
  return 0.2126 * linear(colour.r) + 0.7152 * linear(colour.g) + 0.0722 * linear(colour.b);
}

/** Contrast ratio of a foreground over a background (both composited over `canvas` if translucent). */
export function contrastRatio(foreground: Rgba, background: Rgba, canvas: Rgba): number {
  const bottom = composite(background, canvas);
  const top = composite(foreground, bottom);
  const [lighter, darker] = [luminance(top), luminance(bottom)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}
