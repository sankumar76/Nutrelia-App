import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderServerToHtml } from "../../../../tests/support/render";

// SCR-02 Register (UX section 4.4): title, one H1, the log-in link, and the signed-in redirect that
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
vi.mock("@/actions/auth", () => ({ registerAction: vi.fn() }));

const { default: RegisterPage, generateMetadata } = await import("./page");

const search = (params: Record<string, string | string[] | undefined> = {}) => ({
  searchParams: Promise.resolve(params),
});

beforeEach(() => {
  getSessionUser.mockReset();
  redirect.mockClear();
  getSessionUser.mockResolvedValue(null);
});

describe("/register as a guest", () => {
  it("titles the page 'Create account' (the template adds ' | Nutrelia')", async () => {
    await expect(generateMetadata()).resolves.toEqual({ title: "Create account" });
  });

  it("has one H1, the form and the link to log in", async () => {
    const html = await renderServerToHtml(await RegisterPage(search()));
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Create account<\/h1>/);
    expect(html).toContain("<form");
    expect(html).toContain("Already have an account?");
    expect(html).toMatch(/<a[^>]*href="\/login"[^>]*>Log in<\/a>/);
  });

  it("puts the log-in link after the submit button in the document order", async () => {
    const html = await renderServerToHtml(await RegisterPage(search()));
    expect(html.indexOf('type="submit"')).toBeLessThan(html.indexOf('href="/login"'));
  });

  it("carries no query on the log-in link", async () => {
    const html = await renderServerToHtml(await RegisterPage(search({ next: "/diary" })));
    expect(html).not.toMatch(/href="\/login\?/);
  });

  it("sends nothing but the form's own strings to the browser: no tooltip, no sidebar, no toaster", async () => {
    const html = await renderServerToHtml(await RegisterPage(search()));
    expect(html).not.toMatch(/data-sidebar|sonner|data-slot="tooltip/i);
  });
});

describe("/register as a signed-in visitor (before any form renders)", () => {
  beforeEach(() => {
    getSessionUser.mockResolvedValue({ id: "u1" });
  });

  it("redirects to the Diary by default", async () => {
    await expect(RegisterPage(search())).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary");
  });

  it("redirects to a safe next path", async () => {
    await expect(RegisterPage(search({ next: "/diary/2026-11-18" }))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-11-18");
  });

  it.each(["//evil.example", "https://evil.example", "javascript:alert(1)", "/\\evil.example", ""])(
    "ignores the unsafe next %j",
    async (next) => {
      await expect(RegisterPage(search({ next }))).rejects.toThrow("NEXT_REDIRECT");
      expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary");
    },
  );

  it.each(["/register", "/register?next=/register", "/login", "/login?next=/diary"])(
    "does not loop: the auth page %s is not a target (QLT-03)",
    async (next) => {
      await expect(RegisterPage(search({ next }))).rejects.toThrow("NEXT_REDIRECT");
      expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary");
    },
  );

  it("uses the first of repeated next values", async () => {
    await expect(
      RegisterPage(search({ next: ["/diary/2026-01-01", "//evil.example"] })),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledExactlyOnceWith("/diary/2026-01-01");
  });
});
