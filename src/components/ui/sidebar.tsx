"use client";

import * as React from "react";
import { Slot } from "radix-ui";
import { LabelTooltip } from "@/components/common/label-tooltip";
import { DESKTOP_QUERY, TABLET_QUERY } from "@/lib/breakpoints";
import { buildSidebarCookie } from "@/lib/sidebar-state";
import { cn } from "@/lib/utils";

// Local edits to the CLI output (ADR-005, NUT-15). The shadcn `sidebar` block assumes a JS-chosen
// phone variant, one open state and a keyboard shortcut; this app needs a CSS-chosen layout, two
// states and a cookie that is written only on a wide screen. What changed, and why:
//  - `cn` is imported from `@/lib/utils`; the block is Prettier-formatted.
//  - No phone branch: the `useIsMobile` hook and the `Sheet` are removed. Below 768 px the menu is
//    `display: none` and the bottom bar takes over, so the layout cannot flash or leave a gap.
//    (`sheet.tsx` and `use-mobile.ts` are not added: no Dialog, Sheet or other scroll-lock overlay
//    opens in this story. Only a Tooltip opens, and it injects no `<style>` element, so the
//    `get-nonce` wiring of SEC-07 is not needed yet.)
//  - The rail tooltip is `LabelTooltip`: Radix Tooltip is fetched after hydration from 768 px and
//    never opens while the label is visible (PRF-02, QLT-05).
//  - Two states instead of one (UX section 4.3): the remembered one from 1024 px, an in-memory one
//    from 768 to 1023 px that always starts as the rail. The `nav-rail:` variant in globals.css
//    reads them, so the server HTML is already right.
//  - The cookie is `sidebar_state`, written only at 1024 px and wider, 1 year, `Secure` on HTTPS.
//  - Sizes 224 px and 64 px (shadcn: 256 and 48), 200 ms ease-out, the menu sits in the page flow
//    and pushes the content (no fixed panel and no gap element), sticky so it stays in view.
//  - Menu items follow UX section 4.2 (40 px, 12 px padding and gap, 12 px radius, semibold,
//    `--row-hover`, `--nav-active-*`, 4 px edge bar); group labels are decorative (`aria-hidden`).
//  - Removed because nothing uses them and UX section 4.3 rules them out: the Ctrl/Cmd+B shortcut,
//    `SidebarRail`, `SidebarTrigger` ("Toggle Sidebar" text), `SidebarInset`, and the input, action,
//    badge, skeleton, separator and sub-menu parts.

function readIsDesktop(): boolean {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

/** Server and first client render assume a wide screen; the real width is read right after. */
function readIsDesktopOnServer(): boolean {
  return true;
}

function subscribeToNothing(): () => void {
  return () => undefined;
}

interface SidebarContextProps {
  /** True while the menu is shown at full width (224 px) at the current screen width. */
  readonly expanded: boolean;
  /**
   * False in the server HTML and during hydration, true afterwards. The server cannot know the
   * width, so `expanded` is only a guess until then (QLT-04).
   */
  readonly hydrated: boolean;
  readonly toggleSidebar: () => void;
  /** Id of the menu element, for `aria-controls` on its button. */
  readonly menuId: string;
}

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar(): SidebarContextProps {
  const context = React.useContext(SidebarContext);
  if (context === null) throw new Error("useSidebar must be used within a SidebarProvider.");
  return context;
}

function SidebarProvider({
  defaultOpen = true,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** The remembered state from the `sidebar_state` cookie, read by the server (wide screens). */
  defaultOpen?: boolean;
}) {
  const menuId = React.useId();
  const [desktopOpen, setDesktopOpen] = React.useState(defaultOpen);
  // Below 1024 px the state lives in memory only and every load starts as the rail (UX 4.3).
  const [tabletOpen, setTabletOpen] = React.useState(false);

  // Crossing 768 or 1024 px starts the new width from its own start state again.
  const subscribe = React.useCallback((onChange: () => void) => {
    const queries = [window.matchMedia(DESKTOP_QUERY), window.matchMedia(TABLET_QUERY)];
    const handleChange = (): void => {
      setTabletOpen(false);
      onChange();
    };
    for (const query of queries) query.addEventListener("change", handleChange);
    return () => {
      for (const query of queries) query.removeEventListener("change", handleChange);
    };
  }, []);
  const isDesktop = React.useSyncExternalStore(subscribe, readIsDesktop, readIsDesktopOnServer);
  const hydrated = React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

  const toggleSidebar = React.useCallback(() => {
    if (readIsDesktop()) {
      const next = !desktopOpen;
      setDesktopOpen(next);
      document.cookie = buildSidebarCookie(next, window.location.protocol === "https:");
    } else {
      setTabletOpen((open) => !open);
    }
  }, [desktopOpen]);

  const expanded = isDesktop ? desktopOpen : tabletOpen;
  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({ expanded, hydrated, toggleSidebar, menuId }),
    [expanded, hydrated, toggleSidebar, menuId],
  );

  return (
    <SidebarContext.Provider value={contextValue}>
      <div
        data-slot="sidebar-wrapper"
        data-nav-desktop={desktopOpen ? "expanded" : "collapsed"}
        data-nav-tablet={tabletOpen ? "expanded" : "collapsed"}
        className={cn("group/sidebar-wrapper flex w-full flex-1", className)}
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

function Sidebar({ className, children, ...props }: React.ComponentProps<"div">) {
  const { menuId } = useSidebar();

  return (
    <div
      id={menuId}
      data-slot="sidebar"
      className="nav-rail:w-16 hidden w-56 shrink-0 transition-[width] duration-200 ease-out md:block"
    >
      <div
        data-slot="sidebar-container"
        className={cn(
          "bg-sidebar text-sidebar-foreground border-sidebar-border sticky top-0 flex h-full max-h-svh w-full flex-col overflow-hidden border-r",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </div>
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn("nav-rail:px-2 flex flex-col gap-2 px-3 pt-4", className)}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn("nav-rail:px-2 flex flex-col gap-2 px-3 pt-2 pb-4", className)}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn("flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto", className)}
      {...props}
    />
  );
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group"
      className={cn("nav-rail:px-2 relative flex w-full min-w-0 flex-col px-3 py-2", className)}
      {...props}
    />
  );
}

/** Decorative: the group is named by its own `aria-label`, so the text is hidden from readers. */
function SidebarGroupLabel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      data-slot="sidebar-group-label"
      className={cn(
        "nav-rail:hidden px-3 pt-2 pb-1 text-xs font-semibold tracking-[0.08em] text-(--nav-muted) uppercase",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn("flex w-full min-w-0 flex-col gap-1", className)}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li data-slot="sidebar-menu-item" className={cn("relative", className)} {...props} />;
}

function SidebarMenuButton({
  asChild = false,
  isActive = false,
  tooltip,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  isActive?: boolean;
  /** Item label shown beside the icon while the menu is the rail. */
  tooltip?: string;
}) {
  const Comp = asChild ? Slot.Root : "button";
  const { expanded } = useSidebar();

  const button = (
    <Comp
      data-slot="sidebar-menu-button"
      data-active={isActive ? "true" : undefined}
      className={cn(
        "text-body text-sidebar-foreground not-data-active:hover:bg-row-hover data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground nav-rail:justify-center nav-rail:px-0 relative flex min-h-10 w-full items-center gap-3 rounded-lg px-3 font-semibold whitespace-nowrap no-underline transition-colors data-active:shadow-[inset_4px_0_0_var(--nav-bar)] [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );

  if (tooltip === undefined) return button;

  return (
    <LabelTooltip label={tooltip} side="right" sideOffset={8} suppressed={expanded}>
      {button}
    </LabelTooltip>
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
};
