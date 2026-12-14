import { describe, expect, it } from "vitest";
import messages from "@/messages/en.json";
import {
  BOTTOM_BAR_ITEMS,
  SIDEBAR_GROUPS,
  enabledBottomBarItems,
  enabledSidebarGroups,
  isActivePath,
  navTargetHref,
  type NavGroup,
} from "./nav";

function readKey(path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (node, key) =>
        typeof node === "object" && node !== null ? Reflect.get(node, key) : undefined,
      messages.Nav,
    );
}

describe("navigation config (NUT-15 AC-1, AC-3)", () => {
  const allItems = [...SIDEBAR_GROUPS.flatMap((group) => group.items), ...BOTTOM_BAR_ITEMS];

  it("points every label at a string in en.json and every link at a local path", () => {
    for (const group of SIDEBAR_GROUPS) expect(typeof readKey(group.labelKey)).toBe("string");
    for (const item of allItems) {
      expect(typeof readKey(item.labelKey)).toBe("string");
      expect(item.href.startsWith("/")).toBe(true);
    }
  });

  it("enables the Diary, and More on the phone bar only, at the end of NUT-18 (AC-7)", () => {
    expect(allItems.filter((item) => item.enabled).map((item) => item.id)).toEqual([
      "diary",
      "diary",
      "more",
    ]);
    expect(enabledSidebarGroups().map((group) => group.id)).toEqual(["track"]);
    expect(enabledSidebarGroups().flatMap((group) => group.items.map((item) => item.id))).toEqual([
      "diary",
    ]);
    expect(enabledBottomBarItems().map((item) => item.id)).toEqual(["diary", "more"]);
    expect(enabledBottomBarItems().find((item) => item.id === "more")?.href).toBe("/more");
  });

  it("shows a group, and a tab, as soon as its item is enabled", () => {
    const groups: NavGroup[] = SIDEBAR_GROUPS.map((group) => ({
      ...group,
      items: group.items.map((item) => ({ ...item, enabled: true })),
    }));
    expect(enabledSidebarGroups(groups).map((group) => group.id)).toEqual(["track", "foods"]);
    expect(
      enabledBottomBarItems(BOTTOM_BAR_ITEMS.map((item) => ({ ...item, enabled: true }))).map(
        (item) => item.id,
      ),
    ).toEqual(["diary", "foods", "more"]);
  });

  it("drops a group label when none of its items is enabled", () => {
    const groups: NavGroup[] = SIDEBAR_GROUPS.map((group) => ({
      ...group,
      items: group.items.map((item) => ({ ...item, enabled: false })),
    }));
    expect(enabledSidebarGroups(groups)).toEqual([]);
  });
});

describe("isActivePath", () => {
  it("is active on the path itself and below it only", () => {
    expect(isActivePath("/diary", "/diary")).toBe(true);
    expect(isActivePath("/diary/2026-11-18", "/diary")).toBe(true);
    expect(isActivePath("/diary-archive", "/diary")).toBe(false);
    expect(isActivePath("/foods", "/diary")).toBe(false);
    expect(isActivePath("/", "/diary")).toBe(false);
  });
});

describe("navTargetHref (PRF-04)", () => {
  it("sends the Diary link to the given day, and any other link to its own path", () => {
    const diary = BOTTOM_BAR_ITEMS.find((item) => item.id === "diary");
    const foods = BOTTOM_BAR_ITEMS.find((item) => item.id === "foods");
    if (diary === undefined || foods === undefined) throw new Error("nav item missing");
    expect(navTargetHref(diary, "2026-11-18")).toBe("/diary/2026-11-18");
    expect(navTargetHref(foods, "2026-11-18")).toBe("/foods");
  });

  it("keeps the item current on the day it links to", () => {
    const diary = SIDEBAR_GROUPS.flatMap((group) => group.items).find(
      (item) => item.id === "diary",
    );
    if (diary === undefined) throw new Error("diary item missing");
    expect(isActivePath(navTargetHref(diary, "2026-11-18"), diary.href)).toBe(true);
  });
});
