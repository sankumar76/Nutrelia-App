"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";
import { THEME_STORAGE_KEY } from "./theme-constants";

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
  storageKey: THEME_STORAGE_KEY,
} as const;

/**
 * Light/dark theme that follows the system setting (AC-4). The `dark` class is set on `<html>`
 * before first paint by the inline script in the root layout's <head> (theme-init-script.tsx) and
 * kept in step by next-themes' own script, which carries the request's CSP nonce.
 * Never enable `disableTransitionOnChange`: next-themes would then write the nonce into a
 * `<style nonce>` attribute, which CSS selectors can read and which defeats nonce hiding (SEC-06).
 */
export function ThemeProvider({ children, nonce }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...THEME_SETTINGS} {...(nonce === undefined ? {} : { nonce })}>
      {children}
    </NextThemesProvider>
  );
}
