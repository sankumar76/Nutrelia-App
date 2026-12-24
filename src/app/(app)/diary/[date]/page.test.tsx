import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";

// NUT-15 AC-4 and AC-5: the empty Diary page and its not-found path.

const { notFound } = vi.hoisted(() => ({
  notFound: vi.fn((): never => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
}));

vi.mock("next/navigation", () => ({ notFound }));
const { requireUser } = vi.hoisted(() => ({ requireUser: vi.fn() }));
vi.mock("@/server/auth/guards", () => ({ requireUser }));
vi.mock("next-intl/server", async () =>
  (await import("../../../../../tests/support/intl")).intlServerMock(),
);
vi.mock("@/server/services/mail-delivery", () => ({ isTestMailboxActive: () => false }));
// The banner is rendered for real; its resend control calls this action.
vi.mock("@/actions/auth", () => ({ resendVerificationAction: vi.fn() }));

const { default: DiaryDayPage, generateMetadata } = await import("./page");

const params = (date: string) => ({ params: Promise.resolve({ date }) });
const VERIFIED = { email: "sana@example.test", emailVerified: true };

beforeEach(() => {
  notFound.mockClear();
  requireUser.mockClear();
  requireUser.mockResolvedValue(VERIFIED);
});

describe("/diary/[date] guard (NUT-17 AC-8, NUT-15 review SEC-04)", () => {
  it("asks for a session first, so a guest is redirected before any content or not-found", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT_LOGIN"));
    await expect(DiaryDayPage(params("2026-11-18"))).rejects.toThrow("NEXT_REDIRECT_LOGIN");
    await expect(DiaryDayPage(params("not-a-date"))).rejects.toThrow("NEXT_REDIRECT_LOGIN");
    expect(requireUser).toHaveBeenCalledTimes(2);
    expect(notFound).not.toHaveBeenCalled();
  });
});

describe("/diary/[date] (AC-4)", () => {
  it("shows the date with the month name as the one H1, and one sentence from en.json", async () => {
    const html = renderToStaticMarkup(await DiaryDayPage(params("2026-11-18")));
    expect(html).toContain("<h1");
    expect(html).toMatch(/<h1[^>]*>18 Nov 2026<\/h1>/);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain(messages.Diary.empty);
    expect(html.match(/<p>/g)).toHaveLength(1);
    expect(notFound).not.toHaveBeenCalled();
  });

  it("is the one main landmark and the skip link's target", async () => {
    const html = renderToStaticMarkup(await DiaryDayPage(params("2026-11-18")));
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain('id="main-content"');
    expect(html).toContain('tabindex="-1"');
  });

  it("has no controls: no button, input, link or tab stop inside the page", async () => {
    const html = renderToStaticMarkup(await DiaryDayPage(params("2026-11-18")));
    expect(html).not.toMatch(/<(button|input|select|textarea|a)[\s>]/);
    expect(html).not.toMatch(/role="(button|tab)"/);
    expect(html.match(/tabindex="(-?\d+)"/g)).toEqual(['tabindex="-1"', 'tabindex="-1"']);
  });

  it("hides the decorative icon from assistive technology", async () => {
    const html = renderToStaticMarkup(await DiaryDayPage(params("2026-11-18")));
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it.each(["2024-02-29", "0001-01-01", "9999-12-31"])("renders the valid date %s", async (date) => {
    await DiaryDayPage(params(date));
    expect(notFound).not.toHaveBeenCalled();
  });
});

describe("/diary/[date] for an unverified person (NUT-117 AC-10, EAC-1)", () => {
  const t = messages.Auth.verification.banner;

  it("shows the standing warning under the heading: a named section, not an alert", async () => {
    requireUser.mockResolvedValue({ ...VERIFIED, emailVerified: false });
    const html = renderToStaticMarkup(await DiaryDayPage(params("2026-11-18")));
    expect(html.indexOf(t.title)).toBeGreaterThan(html.indexOf("</h1>"));
    expect(html.indexOf(t.title)).toBeLessThan(html.indexOf(messages.Diary.empty));
    expect(html).toMatch(/<section aria-labelledby="[^"]+"/);
    expect(html).not.toContain('role="alert"');
    expect(html).toContain("sana@example.test</strong>");
    expect(html).toContain(messages.Auth.verification.resend.button);
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });

  it("shows no banner to a verified person", async () => {
    const html = renderToStaticMarkup(await DiaryDayPage(params("2026-11-18")));
    expect(html).not.toContain(t.title);
  });
});

describe("/diary/[date] with a bad date (AC-5)", () => {
  it.each([
    "not-a-date",
    "2026-13-45",
    "2026-02-29",
    "0000-01-01",
    "10000-01-01",
    "2026-1-5",
    "20261118",
    " ",
    "<script>alert(1)</script>",
  ])("answers not-found for %j", async (date) => {
    await expect(DiaryDayPage(params(date))).rejects.toThrow("404");
    expect(notFound).toHaveBeenCalledOnce();
  });
});

describe("/diary/[date] metadata (UX section 4.3)", () => {
  it("titles the page with the date as written in the H1", async () => {
    await expect(generateMetadata(params("2026-11-18"))).resolves.toEqual({
      title: "Diary: 18 Nov 2026",
    });
    await expect(generateMetadata(params("2026-09-30"))).resolves.toEqual({
      title: "Diary: 30 Sep 2026",
    });
  });

  it("gives a bad date the not-found title, never the input", async () => {
    const metadata = await generateMetadata(params("<script>"));
    expect(metadata).toEqual({ title: "Page not found" });
    expect(JSON.stringify(metadata)).not.toContain("script");
  });
});
