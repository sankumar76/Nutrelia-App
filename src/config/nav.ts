import { AppleIcon, BookOpenIcon, EllipsisIcon, type LucideIcon } from "lucide-react";
import { DIARY_ROOT } from "@/lib/dates";

/**
 * Navigation items of the app shell (architecture section 12 rows 10 and 11, A-ARCH-04). Items
 * appear as their features ship: set `enabled` when the route exists. At the end of NUT-18 the Diary
 * and, on the phone bar, More are enabled. `labelKey` is a key below `Nav` in `src/messages/en.json`.
 * Nothing outside this file names a feature item.
 */
export interface NavItem {
  readonly id: string;
  readonly labelKey: string;
  /** The item's section path; it is also the prefix that makes the item current (`isActivePath`). */
  readonly href: string;
  readonly icon: LucideIcon;
  readonly enabled: boolean;
  /** The link opens today's day below `href`, so a click needs no redirect (NUT-15 PRF-04). */
  readonly opensToday?: boolean;
}

export interface NavGroup {
  readonly id: string;
  readonly labelKey: string;
  readonly items: readonly NavItem[];
}

/** Side menu (768 px and wider). Foods arrives in Sprint 4. */
export const SIDEBAR_GROUPS: readonly NavGroup[] = [
  {
    id: "track",
    labelKey: "groups.track",
    items: [
      {
        id: "diary",
        labelKey: "items.diary",
        href: DIARY_ROOT,
        icon: BookOpenIcon,
        enabled: true,
        opensToday: true,
      },
    ],
  },
  {
    id: "foods",
    labelKey: "groups.foods",
    items: [
      {
        id: "my-foods",
        labelKey: "items.myFoods",
        href: "/foods",
        icon: AppleIcon,
        enabled: false,
      },
    ],
  },
];

/** Phone bottom bar (below 768 px). More (Log out) arrived with STORY-02.02. */
export const BOTTOM_BAR_ITEMS: readonly NavItem[] = [
  {
    id: "diary",
    labelKey: "items.diary",
    href: DIARY_ROOT,
    icon: BookOpenIcon,
    enabled: true,
    opensToday: true,
  },
  { id: "foods", labelKey: "items.foods", href: "/foods", icon: AppleIcon, enabled: false },
  { id: "more", labelKey: "items.more", href: "/more", icon: EllipsisIcon, enabled: true },
];

/** Groups that still have an enabled item, each reduced to those items (no orphan group label). */
export function enabledSidebarGroups(groups: readonly NavGroup[] = SIDEBAR_GROUPS): NavGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => item.enabled) }))
    .filter((group) => group.items.length > 0);
}

export function enabledBottomBarItems(items: readonly NavItem[] = BOTTOM_BAR_ITEMS): NavItem[] {
  return items.filter((item) => item.enabled);
}

/** Where an item's link goes: its section path, or today's page below it when `opensToday`. */
export function navTargetHref(item: NavItem, today: string): string {
  return item.opensToday === true ? `${item.href}/${today}` : item.href;
}

/** An item is current on its own path and below it: `/diary` is current on `/diary/2026-11-18`. */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
