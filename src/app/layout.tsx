import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";
import { ThemeProvider } from "@/components/common/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

// Inter is downloaded at build time and served from /_next/static: no browser request to Google
// (NFR-04). Weights 400, 600 and 700 only (UX section 7).
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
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
  // before React hydrates.
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body>
        <ThemeProvider nonce={nonce}>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
