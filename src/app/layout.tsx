import type { Metadata, Viewport } from "next";
import { getTranslations } from "next-intl/server";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";
import { PreviewBanner } from "@/components/app-shell/preview-banner";
import { RouteFocus } from "@/components/app-shell/route-focus";
import { SkipLink } from "@/components/app-shell/skip-link";
import { ThemeInitScript } from "@/components/common/theme-init-script";
import { ThemeProvider } from "@/components/common/theme-provider";

// Inter is downloaded at build time and served from /_next/static: no browser request to Google
// (NFR-04). Weights 400, 600 and 700 only (UX section 7). `preload: false` because Next.js sends a
// preload hint as a `Link` response header that repeats the request's CSP nonce, and the nonce must
// appear only in the CSP header and the HTML (NUT-11 AC-8, AC8-11 in
// e2e/nut-11-ac8-headers-extended.spec.ts). The font is then found through the stylesheet;
// `display: swap` with the adjusted fallback keeps layout shift near zero.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  preload: false,
  variable: "--font-inter",
});

// `viewport-fit=cover` lets the phone bottom bar sit above the home indicator (safe-area inset).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Every page title reads "{page} | Nutrelia"; a page without a title of its own is "Nutrelia"
// (UX section 4.3).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("App");
  return {
    title: { default: t("name"), template: t("titleTemplate") },
    description: t("tagline"),
  };
}

export default async function RootLayout({ children }: { readonly children: ReactNode }) {
  // Render per request so Next.js can put the proxy's CSP nonce on its scripts.
  await connection();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const shell = await getTranslations("Shell");

  // No NextIntlClientProvider yet: without a `messages` prop it serialises every string into every
  // response. Add it with a picked subset when a Client Component needs translations (PRF-07).
  // `suppressHydrationWarning` is required by next-themes: it sets the `dark` class on <html>
  // before React hydrates. The same class is set by the script in <head> first, so no frame can
  // show the wrong theme before the script inside <body> has run (DEF-006).
  //
  // The skip link is the first Tab stop and the test-version banner sits above every page, the
  // ones inside the shell and the ones outside it alike (NUT-15 AC-7, AC-8). There is no
  // toast host here: it adds 16.5 KB of JavaScript to every route, so it is mounted where toasts
  // are raised (PRF-02, C31). The body is a column so the shell fills the height below the banner.
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <ThemeInitScript nonce={nonce} />
      </head>
      <body className="flex min-h-svh flex-col">
        <ThemeProvider nonce={nonce}>
          <SkipLink label={shell("skipLink")} />
          <PreviewBanner />
          <RouteFocus />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
