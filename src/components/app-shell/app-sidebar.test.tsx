import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BOTTOM_BAR_ITEMS, SIDEBAR_GROUPS } from "@/config/nav";
import { renderServerToHtml } from "../../../tests/support/render";

// NUT-15 AC-1, AC-3, AC-7, AC-9: the markup the server sends for the menu and the bottom bar.

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn<() => string>() }));

vi.mock("next/navigation", () => ({ usePathname }));
vi.mock("next-intl/server", async () =>
  (await import("../../../tests/support/intl")).intlServerMock(),
);

const { AppSidebar } = await import("./app-sidebar");
const { BottomBar } = await import("./bottom-bar");
const { AppHeader } = await import("./app-header");

beforeEach(() => {
  usePathname.mockReturnValue("/diary/2026-11-18");
});

async function sidebarHtml(defaultOpen: boolean): Promise<string> {
  return renderServerToHtml(
    <TooltipProvider>
      <SidebarProvider defaultOpen={defaultOpen}>
        <AppSidebar userName="priya_s" />
      </SidebarProvider>
    </TooltipProvider>,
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
    ].map((text) => html.indexOf(text));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("marks only the current item with aria-current=page, in the server HTML", async () => {
    const html = await sidebarHtml(true);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /<a [^>]*aria-current="page"[^>]*href="\/diary"|<a [^>]*href="\/diary"[^>]*aria-current="page"/,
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

  it("holds only enabled items: no Foods group, no Add food button, no Settings or Log out", async () => {
    const html = await sidebarHtml(true);
    expect(html).not.toMatch(/My Foods|Add food|Settings|Log out|disabled/);
    expect(html.match(/<li /g)).toHaveLength(1);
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

describe("BottomBar (AC-3)", () => {
  it("is a nav named Main with one tab, Diary, current, shown only below 768 px", async () => {
    const html = renderToStaticMarkup(await BottomBar());
    expect(html).toContain('<nav aria-label="Main"');
    expect(html).toContain("md:hidden");
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Diary");
    expect(html).toContain("env(safe-area-inset-bottom)");
  });

  it("keeps the label visible under the icon and hides the icon from readers", async () => {
    const html = renderToStaticMarkup(await BottomBar());
    expect(html).toMatch(/aria-hidden="true"[^>]*><svg/);
    expect(html).toContain("h-8 w-14");
  });

  it("has no current tab on another page", async () => {
    usePathname.mockReturnValue("/elsewhere");
    expect(renderToStaticMarkup(await BottomBar())).not.toContain("aria-current");
  });

  it("lists the same enabled item the side menu does", () => {
    const sidebarIds = SIDEBAR_GROUPS.flatMap((group) => group.items).filter(
      (item) => item.enabled,
    );
    const barIds = BOTTOM_BAR_ITEMS.filter((item) => item.enabled);
    expect(barIds.map((item) => item.href)).toEqual(sidebarIds.map((item) => item.href));
  });
});

describe("AppHeader (UX section 4.3)", () => {
  it("is one header with the logo link below 768 px and the menu button from 768 px", async () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <SidebarProvider>{await AppHeader()}</SidebarProvider>
      </TooltipProvider>,
    );
    expect(html.match(/<header/g)).toHaveLength(1);
    expect(html).toMatch(
      /<a [^>]*aria-label="Nutrelia, go to Diary"[^>]*md:hidden|<a [^>]*md:hidden[^>]*aria-label="Nutrelia, go to Diary"/,
    );
    expect(html).toContain('aria-label="Collapse menu"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain("aria-controls=");
    expect(html).toContain("hidden");
    expect(html).toContain("md:inline-flex");
  });

  it("tells the truth about the state: collapsed says Expand menu and aria-expanded false", async () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <SidebarProvider defaultOpen={false}>{await AppHeader()}</SidebarProvider>
      </TooltipProvider>,
    );
    expect(html).toContain('aria-label="Expand menu"');
    expect(html).toContain('aria-expanded="false"');
  });
});
