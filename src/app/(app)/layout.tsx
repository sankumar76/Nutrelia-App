import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-shell/app-header";
import { AppSidebar } from "@/components/app-shell/app-sidebar";
import { BottomBar } from "@/components/app-shell/bottom-bar";
import { PLACEHOLDER_USER } from "@/components/app-shell/placeholder-user";
import { SidebarProvider } from "@/components/ui/sidebar";
import { DEFAULT_TIME_ZONE } from "@/config/app";
import { todayInZone } from "@/lib/dates";
import { SIDEBAR_COOKIE_NAME, parseSidebarState } from "@/lib/sidebar-state";

/**
 * The signed-in shell (architecture C01, NUT-15): side menu from 768 px, bottom bar below it, and a
 * header. The remembered menu state is read here, on the server, so the first paint is already
 * right (AC-9). The Diary links carry today's date from here, so a click goes straight to the day
 * without a redirect (PRF-04); the layout is dynamic because it reads the cookie. There is no
 * Tooltip provider: the rail and menu-button labels load their own, from 768 px (PRF-02). There is
 * no session yet: the page is open and shows a placeholder user until STORY-02.01.
 */
export default async function AppLayout({ children }: { readonly children: ReactNode }) {
  const remembered = (await cookies()).get(SIDEBAR_COOKIE_NAME)?.value;
  const today = todayInZone(DEFAULT_TIME_ZONE);

  return (
    <SidebarProvider defaultOpen={parseSidebarState(remembered)}>
      <AppSidebar userName={PLACEHOLDER_USER.displayUsername} today={today} />
      {/* The bar's height is the bottom padding of `main` below 768 px (see PageContainer). */}
      <div className="flex min-w-0 flex-1 flex-col [--bottom-bar-h:var(--bottom-bar-size)] md:[--bottom-bar-h:0px]">
        <AppHeader today={today} />
        {children}
      </div>
      <BottomBar today={today} />
    </SidebarProvider>
  );
}
