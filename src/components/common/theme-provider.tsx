"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

interface ThemeProviderProps {
  readonly children: ReactNode;
  /** CSP nonce of the current request, so next-themes' inline init script is allowed to run. */
  readonly nonce?: string | undefined;
}

// Class strategy: next-themes toggles `.dark` on <html>, which the Tailwind dark variant follows.
const THEME_SETTINGS = {
  attribute: "class",
  defaultTheme: "system",
  enableSystem: true,
} as const;

/**
 * Light/dark theme that follows the system setting (AC-4). The `dark` class is set on `<html>`
 * before first paint by next-themes' inline script, which carries the request's CSP nonce.
 * No `disableTransitionOnChange`: it would inject a style element, which the nonce-only CSP blocks.
 */
export function ThemeProvider({ children, nonce }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...THEME_SETTINGS} {...(nonce === undefined ? {} : { nonce })}>
      {children}
    </NextThemesProvider>
  );
}
