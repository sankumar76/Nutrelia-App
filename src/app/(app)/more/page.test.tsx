import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderServerToHtml } from "../../../../tests/support/render";

// SCR-27 More (NUT-18 AC-7, UX section 4.4): title, one H1, a list that holds Log out only, and the
// guard that runs first.

const { requireUser } = vi.hoisted(() => ({ requireUser: vi.fn() }));

vi.mock("next-intl/server", async () =>
  (await import("../../../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/server/auth/guards", () => ({ requireUser }));
vi.mock("@/actions/auth", () => ({ logoutAction: vi.fn() }));

const { default: MorePage, generateMetadata } = await import("./page");

beforeEach(() => {
  requireUser.mockReset();
  requireUser.mockResolvedValue({ id: "u1" });
});

describe("/more", () => {
  it("titles the page 'More' (the template adds ' | Nutrelia')", async () => {
    await expect(generateMetadata()).resolves.toEqual({ title: "More" });
  });

  it("checks the session before it renders anything", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(MorePage()).rejects.toThrow("NEXT_REDIRECT");
  });

  it("has one H1, one main and a list holding exactly one item: Log out", async () => {
    const html = await renderServerToHtml(await MorePage());
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>More<\/h1>/);
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html.match(/<li/g)).toHaveLength(1);
    expect(html).not.toMatch(/Friends|Progress|Settings|Admin|aria-disabled|data-disabled/);
  });

  it("logs out with a POST form and a button, never a link", async () => {
    const html = await renderServerToHtml(await MorePage());
    const form = html.match(/<form[^>]*>[\s\S]*?<\/form>/)?.[0] ?? "";
    expect(form).toContain('type="submit"');
    expect(form).toContain("Log out");
    expect(html).not.toMatch(/<a /);
  });
});
