"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isActivePath } from "@/config/nav";
import { cn } from "@/lib/utils";

/**
 * One tab of the phone bottom bar (UX section 4.3): icon above label, 12 px, the active tab on a
 * 56 x 32 px brand-tinted pill, with `aria-current="page"` as well. Inactive tabs keep a
 * transparent pill so icons never jump. `usePathname` also answers on the server, so the active
 * tab is in the HTML.
 */
export function BottomBarTab({
  href,
  activePath,
  label,
  icon,
}: {
  /** Where the tab goes. */
  readonly href: string;
  /** The section the tab stands for: the tab is current on this path and below it. */
  readonly activePath: string;
  readonly label: string;
  /** Rendered by the server (a component cannot be passed to a Client Component). */
  readonly icon: ReactNode;
}) {
  const active = isActivePath(usePathname(), activePath);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "text-small text-muted-foreground flex h-(--s8) w-full flex-col items-center justify-center gap-1 rounded-lg font-semibold no-underline",
        active && "text-brand-ink",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid h-8 w-14 place-items-center rounded-full [&_svg]:size-5",
          active && "bg-sidebar-accent text-sidebar-accent-foreground",
        )}
      >
        {icon}
      </span>
      {label}
    </Link>
  );
}
