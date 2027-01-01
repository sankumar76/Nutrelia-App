import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Logo } from "@/components/common/logo";

/**
 * The frame of the legal pages (UX 4.9.3): the signed-out shell with a logo header that leads to the
 * landing page, and one `main` (the skip link's target) as a column of at most 720 px. No side menu:
 * the pages are public and read the same signed in or out.
 */
export default async function LegalLayout({ children }: { readonly children: ReactNode }) {
  const t = await getTranslations("App");

  return (
    <>
      <header className="mx-auto flex w-full max-w-[720px] px-4 pt-4">
        <Link href="/" className="inline-flex min-h-(--tap) items-center rounded-lg">
          <Logo name={t("name")} />
        </Link>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-6 p-4 focus:outline-none"
      >
        {children}
      </main>
    </>
  );
}
