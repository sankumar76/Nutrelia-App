import { getTranslations } from "next-intl/server";
import { enabledBottomBarItems, navTargetHref } from "@/config/nav";
import { BottomBarTab } from "./bottom-bar-tab";

/**
 * The phone bottom bar, below 768 px (UX sections 4.1 and 4.3, NUT-15 AC-3): fixed, 64 px plus the
 * device's bottom inset, a solid surface with a 1 px line on top. Tabs are equal cells (at most
 * 120 px) centred as a group, so one tab is one centred cell. Shown by CSS only. `today` is the
 * server's current day, so the Diary tab links to it without a redirect (PRF-04).
 */
export async function BottomBar({ today }: { readonly today: string }) {
  const shell = await getTranslations("Shell");
  const nav = await getTranslations("Nav");

  return (
    <nav
      aria-label={shell("navLabel")}
      data-bottom-bar=""
      className="bg-surface-solid border-border fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex justify-center">
        {enabledBottomBarItems().map((item) => (
          <li key={item.id} className="flex max-w-30 flex-1">
            <BottomBarTab
              href={navTargetHref(item, today)}
              activePath={item.href}
              label={nav(item.labelKey)}
              icon={<item.icon aria-hidden="true" />}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}
