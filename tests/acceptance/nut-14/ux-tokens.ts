// QA's own expected values for NUT-14 (independent oracle, test case section 1). Typed in from UX
// spec 0.7.2 section 7 and the approved wireframe `:root` block (docs/03-ux/wireframes/
// nutrelia-screens.html). It imports nothing from the developer's tests or from src/. If the UX
// spec changes, update this file deliberately and say so in the test report.

export type ThemeName = "light" | "dark";

/** Token -> light value. Hex compared case-insensitively; `rgba(...)` after parsing. */
export const LIGHT: Readonly<Record<string, string>> = {
  "--fs-h1": "24px",
  "--fs-h2": "18px",
  "--fs-body": "14px",
  "--fs-small": "12px",
  "--fw-regular": "400",
  "--fw-semibold": "600",
  "--fw-bold": "700",
  "--s1": "4px",
  "--s2": "8px",
  "--s3": "12px",
  "--s4": "16px",
  "--s5": "24px",
  "--s6": "32px",
  "--s7": "48px",
  "--s8": "64px",
  "--radius": "12px",
  "--radius-full": "999px",
  "--tap": "44px",
  "--fs-input": "16px",
  "--field-py": "var(--s2)",
  "--shadow": "0 4px 24px rgba(15, 23, 42, 0.08)",
  "--blur": "blur(12px)",
  "--bg": "#f6f8fb",
  "--surface": "rgba(255, 255, 255, 0.8)",
  "--surface-solid": "#ffffff",
  "--surface-2": "#eef2f6",
  "--border": "#d7dee7",
  "--field-border": "#64748b",
  "--text": "#0f172a",
  "--text-2": "#475569",
  "--brand": "#0f766e",
  "--brand-hover": "#115e59",
  "--on-brand": "#ffffff",
  "--brand-ink": "#0f766e",
  "--logo-a": "#0d9488",
  "--logo-b": "#0f766e",
  "--logo-ink": "#ffffff",
  "--success": "#14703a",
  "--warning": "#8a5a00",
  "--error": "#a8102a",
  "--on-error": "#ffffff",
  "--carbs": "#2563eb",
  "--fat": "#c2410c",
  "--protein": "#3b1a85",
  "--fiber": "#c026d3",
  "--nav-bg": "#f1f5f9",
  "--nav-text": "#1e293b",
  "--nav-muted": "#526277",
  "--nav-active-bg": "#d3efec",
  "--nav-active-text": "#0b4a45",
  "--nav-bar": "#0f766e",
  "--nav-cta-bg": "#0f766e",
  "--nav-cta-text": "#ffffff",
  "--nav-border": "#d7dee7",
  "--th-bg": "#1e293b",
  "--th-text": "#f8fafc",
  "--th-line": "#2dd4bf",
  "--band-bg": "#e4f2f1",
  "--zebra": "rgba(15, 23, 42, 0.035)",
  "--row-hover": "rgba(15, 118, 110, 0.07)",
  "--foot-bg": "#edf1f6",
};

/** Tokens whose dark value differs from the light value (everything else is theme independent). */
export const DARK: Readonly<Record<string, string>> = {
  // The UX section 7 table gives one shadow; the dark value comes from the wireframe (story
  // assumption 4).
  "--shadow": "0 4px 24px rgba(0, 0, 0, 0.4)",
  "--bg": "#0b1220",
  "--surface": "rgba(19, 28, 46, 0.78)",
  "--surface-solid": "#131c2e",
  "--surface-2": "#1b2740",
  "--border": "#2d3b55",
  "--field-border": "#7d8ca5",
  "--text": "#f1f5f9",
  "--text-2": "#b6c2d4",
  "--brand": "#2dd4bf",
  "--brand-hover": "#5eead4",
  "--on-brand": "#042f2e",
  "--brand-ink": "#2dd4bf",
  "--logo-a": "#2dd4bf",
  "--logo-b": "#14b8a6",
  "--logo-ink": "#042f2e",
  "--success": "#4ade80",
  "--warning": "#fbbf24",
  "--error": "#f87171",
  "--on-error": "#450a0a",
  "--carbs": "#8ec5fc",
  "--fat": "#fb923c",
  "--protein": "#8160f6",
  "--fiber": "#f472d0",
  "--nav-bg": "#0f172a",
  "--nav-text": "#e2e8f0",
  "--nav-muted": "#9aa8bd",
  "--nav-active-bg": "#134e4a",
  "--nav-active-text": "#ccfbf1",
  "--nav-bar": "#2dd4bf",
  "--nav-cta-bg": "#2dd4bf",
  "--nav-cta-text": "#042f2e",
  "--nav-border": "#2d3b55",
  "--th-bg": "#26354f",
  "--band-bg": "#123a3a",
  "--zebra": "rgba(255, 255, 255, 0.04)",
  "--row-hover": "rgba(45, 212, 191, 0.1)",
  "--foot-bg": "#1b2740",
};

/** Tokens that exist in the wireframe `:root` but are aliases, not literals. */
export const ALIASES: Readonly<Record<string, string>> = { "--calories": "--brand" };

/** Removed by the Calm Teal palette (UX section 7); none may exist in the build (AC1-04). */
export const REMOVED_TOKENS: readonly string[] = [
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

/** AC-1 shadcn mapping: shadcn variable -> the token it must alias (`var(--token)` exactly). */
export const SHADCN_REQUIRED: Readonly<Record<string, string>> = {
  "--primary": "--brand",
  "--ring": "--brand-ink",
  "--destructive": "--error",
  "--destructive-foreground": "--on-error",
  "--sidebar": "--nav-bg",
  "--sidebar-foreground": "--nav-text",
  "--sidebar-accent": "--nav-active-bg",
  "--sidebar-accent-foreground": "--nav-active-text",
  "--sidebar-border": "--nav-border",
  "--sidebar-primary": "--nav-cta-bg",
  "--sidebar-primary-foreground": "--nav-cta-text",
  "--sidebar-ring": "--brand-ink",
};

/** QA expectation from UX section 7 usage; a deviation is a finding, still asserted here. */
export const SHADCN_EXPECTED: Readonly<Record<string, string>> = {
  "--background": "--bg",
  "--foreground": "--text",
  "--primary-foreground": "--on-brand",
  "--muted-foreground": "--text-2",
  "--input": "--field-border",
  "--popover": "--surface-solid",
};

export interface ContrastPair {
  readonly id: string;
  readonly fg: string;
  readonly bg: string;
  /** Surfaces painted under `bg` when `bg` is translucent (outermost last). */
  readonly under?: string;
  readonly min: 3 | 4.5;
}

const TEXT = 4.5;
const UI = 3;

/** Every pair UX section 8 names, plus the destructive pair and the toast pairs (UX 0.7.2). */
export const PAIRS: readonly ContrastPair[] = [
  { id: "body text on bg", fg: "--text", bg: "--bg", min: TEXT },
  { id: "body text on surface-solid", fg: "--text", bg: "--surface-solid", min: TEXT },
  { id: "body text on glass over bg", fg: "--text", bg: "--surface", under: "--bg", min: TEXT },
  { id: "secondary text on bg", fg: "--text-2", bg: "--bg", min: TEXT },
  { id: "secondary text on surface-solid", fg: "--text-2", bg: "--surface-solid", min: TEXT },
  { id: "secondary text on surface-2", fg: "--text-2", bg: "--surface-2", min: TEXT },
  { id: "link on bg", fg: "--brand-ink", bg: "--bg", min: TEXT },
  { id: "link on surface-solid", fg: "--brand-ink", bg: "--surface-solid", min: TEXT },
  { id: "link on surface-2", fg: "--brand-ink", bg: "--surface-2", min: TEXT },
  { id: "primary button text", fg: "--on-brand", bg: "--brand", min: TEXT },
  { id: "primary button text on hover", fg: "--on-brand", bg: "--brand-hover", min: TEXT },
  { id: "input border on bg", fg: "--field-border", bg: "--bg", min: UI },
  { id: "input border on surface-solid", fg: "--field-border", bg: "--surface-solid", min: UI },
  { id: "focus ring on bg", fg: "--brand-ink", bg: "--bg", min: UI },
  { id: "focus ring on surface-solid", fg: "--brand-ink", bg: "--surface-solid", min: UI },
  { id: "focus ring on surface-2", fg: "--brand-ink", bg: "--surface-2", min: UI },
  { id: "table header text", fg: "--th-text", bg: "--th-bg", min: TEXT },
  { id: "nav text", fg: "--nav-text", bg: "--nav-bg", min: TEXT },
  { id: "nav muted", fg: "--nav-muted", bg: "--nav-bg", min: TEXT },
  { id: "nav active", fg: "--nav-active-text", bg: "--nav-active-bg", min: TEXT },
  { id: "nav cta", fg: "--nav-cta-text", bg: "--nav-cta-bg", min: TEXT },
  { id: "success on bg", fg: "--success", bg: "--bg", min: TEXT },
  { id: "warning on bg", fg: "--warning", bg: "--bg", min: TEXT },
  { id: "error on bg", fg: "--error", bg: "--bg", min: TEXT },
  { id: "success on surface-2", fg: "--success", bg: "--surface-2", min: TEXT },
  { id: "warning on surface-2", fg: "--warning", bg: "--surface-2", min: TEXT },
  { id: "error on surface-2", fg: "--error", bg: "--surface-2", min: TEXT },
  { id: "warning on band", fg: "--warning", bg: "--band-bg", min: TEXT },
  { id: "warning on foot", fg: "--warning", bg: "--foot-bg", min: TEXT },
  { id: "destructive button text", fg: "--on-error", bg: "--error", min: TEXT },
  { id: "carbs dot", fg: "--carbs", bg: "--bg", min: UI },
  { id: "fat dot", fg: "--fat", bg: "--bg", min: UI },
  { id: "protein dot", fg: "--protein", bg: "--bg", min: UI },
  { id: "fiber dot", fg: "--fiber", bg: "--bg", min: UI },
  { id: "logo glyph on logo-a", fg: "--logo-ink", bg: "--logo-a", min: UI },
  { id: "logo glyph on logo-b", fg: "--logo-ink", bg: "--logo-b", min: UI },
  // Toast (UX 0.7.2 "Toast look" and "Toast focus ring"): inverted surface.
  { id: "toast text on toast surface", fg: "--bg", bg: "--text", min: TEXT },
  { id: "toast action ring on toast surface", fg: "--bg", bg: "--text", min: UI },
  { id: "toast ring on page bg", fg: "--brand-ink", bg: "--bg", min: UI },
  { id: "toast ring on page surface-solid", fg: "--brand-ink", bg: "--surface-solid", min: UI },
];
