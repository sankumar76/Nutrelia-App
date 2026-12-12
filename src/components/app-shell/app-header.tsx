import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/common/logo";
import { diaryDayPath } from "@/lib/dates";
import { MenuToggle } from "./menu-toggle";

/**
 * The page header landmark (UX section 4.3): 56 px, outside `main`, not sticky. Below 768 px it
 * holds the logo (the side menu is not in the page); from 768 px it holds the menu button and the
 * logo lives at the top of the side menu. Which one shows is decided by CSS alone. The logo links to
 * the server's current day (`today`), so the click needs no redirect (PRF-04).
 */
export async function AppHeader({ today }: { readonly today: string }) {
  const shell = await getTranslations("Shell");
  const app = await getTranslations("App");

  return (
    <header className="bg-background border-border flex h-14 shrink-0 items-center border-b px-4 md:px-6">
      <Link
        href={diaryDayPath(today)}
        aria-label={shell("logoLabel")}
        className="rounded-lg md:hidden"
      >
        <Logo name={app("name")} />
      </Link>
      <MenuToggle
        menuLabel={shell("menuLabel")}
        collapseLabel={shell("menuCollapse")}
        expandLabel={shell("menuExpand")}
      />
    </header>
  );
}
