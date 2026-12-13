import { THEME_STORAGE_KEY } from "./theme-constants";

/**
 * Runs in `<head>`, before the parser reaches `<body>`, and sets the `light` or `dark` class and
 * `color-scheme` on `<html>` exactly as next-themes' own script does for this app's settings
 * (class strategy, default "system"). The next-themes script sits inside `<body>`, so a browser
 * can produce a frame after `<body>` exists and before that script ran: the light page in a dark
 * system (DEF-006). Everything is read at run time and nothing is written but the class and the
 * colour scheme. The theme is stored in `localStorage` under `THEME_STORAGE_KEY`.
 */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement;var s="system";try{s=localStorage.getItem("${THEME_STORAGE_KEY}")||s}catch(e){}var t=s==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):s;d.classList.remove("light","dark");d.classList.add(t);if(t==="light"||t==="dark")d.style.colorScheme=t})()`;

interface ThemeInitScriptProps {
  /** CSP nonce of the current request: without it the browser blocks the inline script. */
  readonly nonce?: string | undefined;
}

/** The inline theme script for the root layout's `<head>` (see `THEME_INIT_SCRIPT`). */
export function ThemeInitScript({ nonce }: ThemeInitScriptProps) {
  // React passes the string through as script text (only `</script` is escaped), so no raw HTML
  // sink is needed. The nonce is the browser's to hide after parsing, hence the hydration flag.
  return (
    <script {...(nonce === undefined ? {} : { nonce })} suppressHydrationWarning>
      {THEME_INIT_SCRIPT}
    </script>
  );
}
