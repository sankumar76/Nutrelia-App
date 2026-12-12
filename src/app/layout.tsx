import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";
import { ThemeInitScript } from "@/components/common/theme-init-script";
import { ThemeProvider } from "@/components/common/theme-provider";
import { Toaster } from "@/components/ui/sonner";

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

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("App");
  return { title: t("name"), description: t("tagline") };
}

export default async function RootLayout({ children }: { readonly children: ReactNode }) {
  // Render per request so Next.js can put the proxy's CSP nonce on its scripts.
  await connection();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  // No NextIntlClientProvider yet: without a `messages` prop it serialises every string into every
  // response. Add it with a picked subset when a Client Component needs translations (PRF-07).
  // `suppressHydrationWarning` is required by next-themes: it sets the `dark` class on <html>
  // before React hydrates. The same class is set by the script in <head> first, so no frame can
  // show the wrong theme before the script inside <body> has run (DEF-006).
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <ThemeInitScript nonce={nonce} />
      </head>
      <body>
        <ThemeProvider nonce={nonce}>
          {/*
            Shell content wrapper (DEF-012, NUT-85). A 400-character word used to widen the
            document to 3305px at 1440x900 because a flex/grid child keeps its intrinsic
            minimum width. `min-w-0` lets the wrapper shrink, `break-words` wraps the word,
            so `html` scrollWidth stays at the viewport width.
          */}
          <div className="min-w-0 break-words">{children}</div>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
