import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import type { ReactNode } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("App");
  return { title: t("name"), description: t("tagline") };
}

export default async function RootLayout({ children }: { readonly children: ReactNode }) {
  // Render per request so Next.js can put the proxy's CSP nonce on its scripts.
  await connection();

  // No NextIntlClientProvider yet: without a `messages` prop it serialises every string into every
  // response. Add it with a picked subset when a Client Component needs translations (PRF-07).
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
