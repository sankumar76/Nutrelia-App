import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderServerToHtml } from "../../../../tests/support/render";

// SCR-04 Log in (UX section 4.4): title, one H1, the sign-up link, and the signed-in redirect that
// happens before any form renders.

const { getSessionUser, redirect } = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next-intl/server", async () =>
  (await import("../../../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/server/auth/guards", () => ({ getSessionUser }));
vi.mock("@/actions/auth", () => ({ loginAction: vi.fn() }));

const { default: LoginPage, generateMetadata } = await import("./page");

const search = (params: Record<string, string | string[] | undefined> = {}) => ({
  searchParams: Promise.resolve(params),
});

beforeEach(() => {
  getSessionUser.mockReset();
  redirect.mockClear();
  getSessionUser.mockResolvedValue(null);
});

describe("/login as a guest", () => {
  it("titles the page 'Log in' (the template adds ' | Nutrelia')", async () => {
    await expect(generateMetadata()).resolves.toEqual({ title: "Log in" });
  });

  it("has one H1 'Log in', the form and the link to create an account", async () => {
    const html = await renderServerToHtml(await LoginPage(search()));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Log in<\/h1>/);
    expect(html).toContain("<form");
    expect(html).toContain("New to Nutrelia?");
    expect(html).toMatch(/<a[^>]*href="\/register"[^>]*>Create an account<\/a>/);
  });

  it("puts the sign-up link after the submit button in the document order", async () => {
    const html = await renderServerToHtml(await LoginPage(search()));
    expect(html.indexOf('type="submit"')).toBeLessThan(html.indexOf('href="/register"'));
  });

  it("does not forward next to the sign-up link", async () => {
    const html = await renderServerToHtml(await LoginPage(search({ next: "/diary" })));
    expect(html).toMatch(/href="\/register"/);
    expect(html).not.toMatch(/href="\/register\?/);
  });

  it("never echoes the next value into the page markup", async () => {
    const html = await renderServerToHtml(
      await LoginPage(search({ next: '/"><script>alert(1)</script>' })),
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("alert(1)");
  });

  it("sends nothing but the form's own strings to the browser: no tooltip, no sidebar, no toaster", async () => {
    const html = await renderServerToHtml(await LoginPage(search()));
    expect(html).not.toMatch(/data-sidebar|sonner|data-slot="tooltip/i);
  });

  it("does not redirect a guest", async () => {
    await LoginPage(search({ next: "/diary" }));
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("/login as a signed-in visitor (before any form renders)", () => {
  beforeEach(() => {
    getSessionUser.mockResolvedValue({ id: "u1" });
    // Today's Diary is read from the clock: 12:00 UTC is 17:30 on the 18th in the app's zone.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-18T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("goes straight to today's Diary by default", async () => {
    await expect(LoginPage(search())).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
  });

  it("goes to a safe next path", async () => {
    await expect(LoginPage(search({ next: "/more" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/more");
  });

  it("takes the first of several next values", async () => {
    await expect(LoginPage(search({ next: ["/more", "/diary"] }))).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/more");
  });

  it.each(["//evil.example", "https://evil.example", "/\\evil.example", "/login", "/api/x"])(
    "ignores the unsafe next %j",
    async (next) => {
      await expect(LoginPage(search({ next }))).rejects.toThrow("NEXT_REDIRECT");
      expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
    },
  );
});
