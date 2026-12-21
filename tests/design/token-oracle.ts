import { parseColor, type Rgba } from "./contrast";
import { readThemeTokens, resolveToken } from "./css-tokens";

// NUT-14: the typed-in oracle that the design-token tests compare globals.css with. Expected
// values come from UX spec section 7 and the approved wireframe `:root` block. Shared by
// tokens-ac1.test.ts (AC-1) and contrast-ac5.test.ts (AC-5).

export const TEXT = 4.5;
export const UI = 3;

/** [light, dark]; `null` for dark means "same as light, not redeclared in .dark". */
export const EXPECTED: Readonly<Record<string, readonly [string, string | null]>> = {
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
  // Field text (UX 4.6, Q29): the phone value; 14 px from 768 px and 16 px on a short touch screen.
  "--fs-input": ["16px", null],
  // Field vertical padding (UX 4.6.1): 8 px; 4 px on a short touch screen so a 24 px line fits 40 px.
  "--field-py": ["var(--s2)", null],
};

/** shadcn variable -> token it must alias (ADR-005, AC-1). */
export const SHADCN_ALIASES: Readonly<Record<string, string>> = {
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
export const REMOVED_TOKENS = [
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

export const tokens = readThemeTokens();

export function themeValue(theme: "light" | "dark", name: string): string {
  return resolveToken(tokens, theme, name);
}

export function colour(theme: "light" | "dark", name: string): Rgba {
  return parseColor(themeValue(theme, name));
}
