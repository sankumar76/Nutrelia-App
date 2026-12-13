import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import messages from "@/messages/en.json";
import { PageContainer } from "./page-container";
import { PageHeading } from "./page-heading";
import { SkipLink } from "./skip-link";

// NUT-15 AC-7: the skip link and the target it jumps to.

describe("SkipLink and its target (AC-7)", () => {
  it("is a link to #main-content that is hidden until it has focus", () => {
    const html = renderToStaticMarkup(<SkipLink label={messages.Shell.skipLink} />);
    expect(html).toContain('href="#main-content"');
    expect(html).toContain("Skip to main content");
    expect(html).toContain("sr-only");
    expect(html).toContain("focus:not-sr-only");
    expect(html).not.toContain("display:none");
  });

  it("restores its padding in the focus state so the focused target is at least 24 px (AC7-09, DEF-010)", () => {
    // sr-only and focus:not-sr-only both set padding to 0, so the padding must be a focus: class.
    const html = renderToStaticMarkup(<SkipLink label={messages.Shell.skipLink} />);
    expect(html).toContain("focus:px-4");
    expect(html).toContain("focus:py-2");
    expect(html).not.toMatch(/[\s"](px|py|p)-\d/);
  });

  it("targets the one main, which can take focus but is not a tab stop", () => {
    const html = renderToStaticMarkup(<PageContainer>x</PageContainer>);
    expect(html).toMatch(/^<main id="main-content" tabindex="-1"/);
  });

  it("gives the H1 tabindex -1 so route changes can move focus to it", () => {
    expect(renderToStaticMarkup(<PageHeading>18 Nov 2026</PageHeading>)).toBe(
      '<h1 tabindex="-1">18 Nov 2026</h1>',
    );
  });
});
