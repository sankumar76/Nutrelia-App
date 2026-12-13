import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/common/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { enabledSidebarGroups, navTargetHref } from "@/config/nav";
import { diaryDayPath } from "@/lib/dates";
import { SideNavLink } from "./side-nav-link";
import { UserCard } from "./user-card";

/**
 * The side menu (UX section 4.2, NUT-15 AC-1, AC-2, AC-9): logo, the enabled groups from
 * `config/nav.ts`, and the user card at the bottom. A Server Component: only the links and the
 * collapse state need the browser. The CSS decides what shows at each width.
 */
export async function AppSidebar({
  userName,
  today,
}: {
  readonly userName: string;
  /** The server's current day, so the Diary links go to it without a redirect (PRF-04). */
  readonly today: string;
}) {
  const shell = await getTranslations("Shell");
  const nav = await getTranslations("Nav");
  const app = await getTranslations("App");

  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href={diaryDayPath(today)}
          aria-label={shell("logoLabel")}
          className="text-sidebar-foreground nav-rail:justify-center nav-rail:px-0 nav-rail:[&_[data-slot=logo-name]]:hidden flex min-h-10 items-center rounded-lg px-2"
        >
          <Logo name={app("name")} className="text-sidebar-foreground" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label={shell("navLabel")}>
          {enabledSidebarGroups().map((group) => (
            <SidebarGroup key={group.id} role="group" aria-label={nav(group.labelKey)}>
              <SidebarGroupLabel>{nav(group.labelKey)}</SidebarGroupLabel>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SideNavLink
                      href={navTargetHref(item, today)}
                      activePath={item.href}
                      label={nav(item.labelKey)}
                      icon={<item.icon aria-hidden="true" />}
                    />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <UserCard name={userName} />
      </SidebarFooter>
    </Sidebar>
  );
}
