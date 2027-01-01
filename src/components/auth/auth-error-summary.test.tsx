import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AuthErrorSummary, type SummaryItem } from "./auth-error-summary";

const linesOf = (items: readonly SummaryItem[]) => {
  const html = renderToStaticMarkup(
    <AuthErrorSummary
      summary="fields"
      items={items}
      labels={{ summaryTitle: "Check these fields", internal: "Server failed." }}
      ref={createRef<HTMLDivElement>()}
    />,
  );
  return [...html.matchAll(/<li>(.*?)<\/li>/g)].map((match) => match[1]);
};

describe("AuthErrorSummary lines (NUT-119 AC-7, UX 4.9.2)", () => {
  it("lists a text field as label and message, without a link", () => {
    expect(linesOf([{ field: "email", label: "Email", message: "Enter an email." }])).toEqual([
      "Email: Enter an email.",
    ]);
  });

  it("lists a tick box as its message alone, linking to the box", () => {
    const [line] = linesOf([
      { field: "privacyConsent", label: null, message: "Tick the box.", targetId: "box-1" },
    ]);

    expect(line).toMatch(/^<a href="#box-1"[^>]*>Tick the box\.<\/a>$/);
  });
});
