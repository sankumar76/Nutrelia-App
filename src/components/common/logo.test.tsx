import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Logo } from "./logo";

describe("Logo (NUT-14 AC-8)", () => {
  it("shows the given name as text", () => {
    expect(renderToStaticMarkup(<Logo name="Nutrelia" />)).toContain("Nutrelia");
  });

  it("hides the decorative mark from assistive technology", () => {
    const html = renderToStaticMarkup(<Logo name="Nutrelia" />);
    expect(html).toContain('<svg aria-hidden="true"');
    expect(html).not.toContain("<title");
  });

  it("builds the mark gradient from the logo tokens, with no inline style", () => {
    const html = renderToStaticMarkup(<Logo name="Nutrelia" />);
    expect(html).toContain("[stop-color:var(--logo-a)]");
    expect(html).toContain("[stop-color:var(--logo-b)]");
    expect(html).not.toContain("style=");
  });

  it("gives every instance its own gradient id", () => {
    const html = renderToStaticMarkup(
      <>
        <Logo name="Nutrelia" />
        <Logo name="Nutrelia" />
      </>,
    );
    const ids = [...html.matchAll(/<linearGradient id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(html).toContain(`fill="url(#${String(id)})"`);
  });
});
