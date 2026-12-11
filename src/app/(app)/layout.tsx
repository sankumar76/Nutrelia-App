import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-shell/app-header";
import { AppSidebar } from "@/components/app-shell/app-sidebar";
import { BottomBar } from "@/components/app-shell/bottom-bar";
import { PLACEHOLDER_USER } from "@/components/app-shell/placeholder-user";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SIDEBAR_COOKIE_NAME, parseSidebarState } from "@/lib/sidebar-state";

/**
 * The signed-in shell (architecture C01, NUT-15): side menu from 768 px, bottom bar below it, and a
 * header. The remembered menu state is read here, on the server, so the first paint is already
 * right (AC-9). `TooltipProvider` lives here and not in the root layout: it costs about 30 KB of
 * JavaScript, which only these pages need (architecture section 10, UI rule 4). There is no session
 * yet: the page is open and shows a placeholder user until STORY-02.01.
 */
export default async function AppLayout({ children }: { readonly children: ReactNode }) {
  const remembered = (await cookies()).get(SIDEBAR_COOKIE_NAME)?.value;

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={parseSidebarState(remembered)}>
        <AppSidebar userName={PLACEHOLDER_USER.displayUsername} />
        {/* The bar's height is the bottom padding of `main` below 768 px (see PageContainer). */}
        <div className="flex min-w-0 flex-1 flex-col [--bottom-bar-h:calc(4rem+env(safe-area-inset-bottom))] md:[--bottom-bar-h:0px]">
          <AppHeader />
          {children}
        </div>
        <BottomBar />
      </SidebarProvider>
    </TooltipProvider>
  );
}
