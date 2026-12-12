"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { isActivePath } from "@/config/nav";

/**
 * One side-menu item. Client-side only to read the current path: `usePathname` also answers during
 * server rendering, so `aria-current="page"` is already in the HTML (no flash). The label stays
 * for screen readers while the menu is the rail; there the tooltip shows it.
 */
export function SideNavLink({
  href,
  activePath,
  label,
  icon,
}: {
  /** Where the link goes. */
  readonly href: string;
  /** The section the item stands for: the item is current on this path and below it. */
  readonly activePath: string;
  readonly label: string;
  /** Rendered by the server (a component cannot be passed to a Client Component). */
  readonly icon: ReactNode;
}) {
  const active = isActivePath(usePathname(), activePath);

  return (
    <SidebarMenuButton asChild isActive={active} tooltip={label}>
      <Link href={href} aria-current={active ? "page" : undefined}>
        {icon}
        <span className="nav-rail:sr-only">{label}</span>
      </Link>
    </SidebarMenuButton>
  );
}
