import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Input } from "./input";

// NUT-115 (Q29, D-038): the text typed in a field is sized by the `--fs-input` token through the
// shared `field-text` class (AC-9), never by `text-sm` / `text-base`, which are 14 px in this repo.

function classesOf(html: string): string[] {
  const match = /class="([^"]*)"/.exec(html);
  return (match?.[1] ?? "").split(/\s+/);
}

describe("Input field text (NUT-115 AC-9, AC-4 pattern)", () => {
  it("takes its size and vertical padding from the field-text utility", () => {
    const classes = classesOf(renderToStaticMarkup(<Input aria-label="Name" />));
    expect(classes).toContain("field-text");
  });

  it("has no text-size or vertical padding class of its own", () => {
    const classes = classesOf(renderToStaticMarkup(<Input aria-label="Name" />));
    const own = classes.filter((name) => !name.startsWith("file:"));
    expect(own.filter((name) => /^text-(?:xs|sm|base|lg|small|body)$/.test(name))).toEqual([]);
    expect(own.filter((name) => /^py-/.test(name))).toEqual([]);
  });

  it("keeps the tap-target height, the colour and the placeholder colour next to the size", () => {
    const classes = classesOf(renderToStaticMarkup(<Input aria-label="Name" />));
    expect(classes).toContain("min-h-(--tap)");
    expect(classes).toContain("text-foreground");
    expect(classes).toContain("placeholder:text-muted-foreground");
  });

  it("gives every type (text, email, password, date) the same size class", () => {
    for (const type of ["text", "email", "password", "date"] as const) {
      const classes = classesOf(renderToStaticMarkup(<Input type={type} aria-label={type} />));
      expect(classes, type).toContain("field-text");
    }
  });

  it("passes a placeholder and a disabled state through without changing the size class", () => {
    const html = renderToStaticMarkup(<Input aria-label="Name" placeholder="Name" disabled />);
    expect(html).toContain('placeholder="Name"');
    expect(classesOf(html)).toContain("field-text");
  });

  it("a caller class is added after the shared classes and does not remove field-text", () => {
    const classes = classesOf(renderToStaticMarkup(<Input aria-label="Name" className="w-24" />));
    expect(classes).toContain("field-text");
    expect(classes).toContain("w-24");
  });
});
