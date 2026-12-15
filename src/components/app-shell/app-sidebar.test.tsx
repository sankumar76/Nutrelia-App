import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@/components/ui/sidebar";
import { BOTTOM_BAR_ITEMS, SIDEBAR_GROUPS } from "@/config/nav";
import { renderServerToHtml } from "../../../tests/support/render";

// NUT-15 AC-1, AC-3, AC-7, AC-9: the markup the server sends for the menu and the bottom bar.

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn<() => string>() }));

vi.mock("next/navigation", () => ({ usePathname }));
vi.mock("next-intl/server", async () =>
  (await import("../../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/actions/auth", () => ({ logoutAction: vi.fn() }));

const { AppSidebar } = await import("./app-sidebar");
const { BottomBar } = await import("./bottom-bar");
const { AppHeader } = await import("./app-header");

const TODAY = "2026-11-18";

beforeEach(() => {
  usePathname.mockReturnValue("/diary/2026-11-18");
});

async function sidebarHtml(defaultOpen: boolean): Promise<string> {
  return renderServerToHtml(
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar userName="priya_s" today={TODAY} />
    </SidebarProvider>,
  );
}

describe("AppSidebar (AC-1, AC-7)", () => {
  it("shows the logo, the Track group with Diary, and the user card, in that order", async () => {
    const html = await sidebarHtml(true);
    const positions = [
      "Nutrelia, go to Diary",
      "Track",
      ">Diary<",
      ">PS<",
      "priya_s",
      "Signed in",
      "Log out",
    ].map((text) => html.indexOf(text));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("marks only the current item with aria-current=page, in the server HTML", async () => {
    const html = await sidebarHtml(true);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    // The link goes to today's day (no redirect); the item is current on any day below /diary.
    expect(html).toMatch(
      /<a [^>]*aria-current="page"[^>]*href="\/diary\/2026-11-18"|<a [^>]*href="\/diary\/2026-11-18"[^>]*aria-current="page"/,
    );
    usePathname.mockReturnValue("/foods");
    expect(await sidebarHtml(true)).not.toContain("aria-current");
  });

  it("names the nav 'Main' and the group by its own label, with the visible label hidden from readers", async () => {
    const html = await sidebarHtml(true);
    expect(html).toContain('<nav aria-label="Main">');
    expect(html).toMatch(/role="group"[^>]*aria-label="Track"|aria-label="Track"[^>]*role="group"/);
    expect(html).toMatch(/<div aria-hidden="true"[^>]*>Track<\/div>/);
  });

  it("holds only enabled items: no Foods group, no Add food button, no Settings, no More (AC-7)", async () => {
    const html = await sidebarHtml(true);
    expect(html).not.toMatch(/My Foods|Add food|Settings|More|aria-disabled|data-disabled/);
    expect(html.match(/<li /g)).toHaveLength(1);
  });

  it("ends the user card with a Log out button in a form, hidden while the menu is the rail (AC-6, AC-7)", async () => {
    const html = await sidebarHtml(true);
    const form = html.match(/<form[^>]*>[\s\S]*?<\/form>/)?.[0] ?? "";
    expect(form).toContain('type="submit"');
    expect(form).toContain("Log out");
    // Out of the accessibility tree and the tab order in the rail: display none, never sr-only.
    const wrapper = html.match(/<div class="([^"]*)"><form/)?.[1] ?? "";
    expect(wrapper).toContain("nav-rail:hidden");
    expect(wrapper).not.toMatch(/sr-only|opacity-0/);
    // 32 px high, and the last thing in the menu.
    expect(form).toContain("min-h-8");
    expect(html.indexOf("Log out")).toBeGreaterThan(html.indexOf("Signed in"));
    expect(html).not.toMatch(/<a [^>]*logout|href="[^"]*(logout|sign-out)/i);
  });

  it("keeps the avatar decorative and the user's name beside it", async () => {
    const html = await sidebarHtml(true);
    expect(html).toMatch(
      /<span[^>]*aria-hidden="true"[^>]*data-slot="user-initials"|<span[^>]*data-slot="user-initials"[^>]*aria-hidden="true"/,
    );
  });

  it("is hidden below 768 px by CSS and in the page flow (no fixed panel)", async () => {
    const html = await sidebarHtml(true);
    expect(html).toContain("hidden");
    expect(html).toContain("md:block");
    expect(html).not.toMatch(/\bfixed\b/);
  });
});

describe("remembered state in the server HTML (AC-9)", () => {
  it("renders the remembered state for wide screens and the rail for tablets, with no style attribute", async () => {
    const expanded = await sidebarHtml(true);
    expect(expanded).toContain('data-nav-desktop="expanded"');
    expect(expanded).toContain('data-nav-tablet="collapsed"');
    const collapsed = await sidebarHtml(false);
    expect(collapsed).toContain('data-nav-desktop="collapsed"');
    expect(collapsed).toContain('data-nav-tablet="collapsed"');
    expect(collapsed).not.toContain("style=");
  });
});

describe("BottomBar (AC-3, NUT-18 AC-7)", () => {
  it("is a nav named Main with two tabs, Diary (current) and More, shown only below 768 px", async () => {
    const html = renderToStaticMarkup(await BottomBar({ today: TODAY }));
    expect(html).toContain('<nav aria-label="Main"');
    expect(html).toContain("md:hidden");
    expect(html.match(/<a /g)).toHaveLength(2);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain("Diary");
    expect(html).toMatch(/<a [^>]*href="\/more"[^>]*>/);
    expect(html).toContain("More");
    expect(html).toContain("env(safe-area-inset-bottom)");
  });

  it("keeps the label visible under the icon and hides the icon from readers", async () => {
    const html = renderToStaticMarkup(await BottomBar({ today: TODAY }));
    expect(html).toMatch(/aria-hidden="true"[^>]*><svg/);
    expect(html).toContain("h-8 w-14");
  });

  it("marks More, and only More, as the current tab on /more", async () => {
    usePathname.mockReturnValue("/more");
    const html = renderToStaticMarkup(await BottomBar({ today: TODAY }));
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /<a [^>]*aria-current="page"[^>]*href="\/more"|<a [^>]*href="\/more"[^>]*aria-current="page"/,
    );
  });

  it("has no current tab on another page", async () => {
    usePathname.mockReturnValue("/elsewhere");
    expect(renderToStaticMarkup(await BottomBar({ today: TODAY }))).not.toContain("aria-current");
  });

  it("lists the side menu's items plus More, which only the phone bar has", () => {
    const sidebarHrefs = SIDEBAR_GROUPS.flatMap((group) => group.items)
      .filter((item) => item.enabled)
      .map((item) => item.href);
    const barHrefs = BOTTOM_BAR_ITEMS.filter((item) => item.enabled).map((item) => item.href);
    expect(barHrefs).toEqual([...sidebarHrefs, "/more"]);
  });
});

describe("AppHeader (UX section 4.3)", () => {
  it("is one header with the logo link below 768 px and the menu button from 768 px", async () => {
    const html = renderToStaticMarkup(
      <SidebarProvider>{await AppHeader({ today: TODAY })}</SidebarProvider>,
    );
    expect(html.match(/<header/g)).toHaveLength(1);
    expect(html).toMatch(
      /<a [^>]*aria-label="Nutrelia, go to Diary"[^>]*md:hidden|<a [^>]*md:hidden[^>]*aria-label="Nutrelia, go to Diary"/,
    );
    expect(html).toMatch(/<a [^>]*href="\/diary\/2026-11-18"/);
    expect(html).toContain("aria-controls=");
    expect(html).toContain("hidden");
    expect(html).toContain("md:inline-flex");
  });

  it("says nothing about the state before hydration: named Menu, no aria-expanded (QLT-04)", async () => {
    // The server cannot know the width, so "Collapse menu" would be wrong at 768 to 1023 px, where
    // the rail shows. The real name and state arrive with hydration (e2e tests cover them).
    for (const defaultOpen of [true, false]) {
      const html = renderToStaticMarkup(
        <SidebarProvider defaultOpen={defaultOpen}>
          {await AppHeader({ today: TODAY })}
        </SidebarProvider>,
      );
      expect(html).toContain('aria-label="Menu"');
      expect(html).not.toContain("aria-expanded");
      expect(html).not.toMatch(/Collapse menu|Expand menu/);
    }
  });

  it("renders no tooltip markup in the server HTML: the tooltip module loads after hydration (PRF-02)", async () => {
    const html = renderToStaticMarkup(
      <SidebarProvider>{await AppHeader({ today: TODAY })}</SidebarProvider>,
    );
    expect(html).not.toMatch(/data-slot="tooltip|aria-describedby|data-state=/);
  });
});
