import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";

// NUT-15 AC-5: the not-found page (SCR-24 template).

vi.mock("next-intl/server", async () =>
  (await import("../../../tests/support/intl")).intlServerMock(),
);

const { NotFoundContent, getNotFoundMetadata } = await import("./not-found-content");

describe("NotFoundContent (AC-5)", () => {
  it("shows the SCR-24 template: icon, one H1, one sentence, one primary button back to the Diary", async () => {
    const html = renderToStaticMarkup(await NotFoundContent());
    expect(html).toContain("We could not find that page");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain(messages.NotFound.body);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toMatch(
      /<a [^>]*href="\/diary"[^>]*data-variant="default"|<a [^>]*data-variant="default"[^>]*href="\/diary"/,
    );
    expect(html).toContain("Back to Diary");
    expect(html).toMatch(/<span aria-hidden="true"[^>]*><svg/);
  });

  it("shows no code and does not repeat the address", async () => {
    const html = renderToStaticMarkup(await NotFoundContent());
    const visibleText = html.replaceAll(/<[^>]*>/g, " ");
    expect(visibleText).not.toMatch(/404|\d{3,}/);
    expect(visibleText).not.toContain("not-a-date");
  });

  it("has the title 'Page not found' for the metadata template", async () => {
    await expect(getNotFoundMetadata()).resolves.toEqual({ title: "Page not found" });
  });
});
