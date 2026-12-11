import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import copy from "@/messages/error-page.en.json";
import ErrorPage from "./error";

// NUT-15 AC-6: the error page is verified by rendering it (PO decision OQ-2; there is no /dev/fail
// in this story). The Next.js error boundary passes `error` too; the page must never show it.

/** Elements of a given component type in an element tree, without rendering any component. */
function findByType(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) {
    return (node as ReactNode[]).flatMap((child) => findByType(child, type));
  }
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  const own = node.type === type ? [node] : [];
  return [...own, ...findByType(node.props["children"] as ReactNode, type)];
}

const leakyError = Object.assign(new Error("SECRET-QA-PROBE-7f3a at /src/server/db.ts:42"), {
  digest: "d1g3st9",
});

describe("error page (AC-6)", () => {
  const reset = vi.fn();
  const html = renderToStaticMarkup(
    <ErrorPage {...({ error: leakyError, reset } as { reset: () => void })} />,
  );

  it("says what happened in plain words, with the one H1 and one main", () => {
    expect(html).toContain(copy.title);
    expect(html).toContain(copy.body);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<main/g)).toHaveLength(1);
  });

  it("shows no message, digest, path, code or stack of the error", () => {
    expect(html).not.toContain("SECRET-QA-PROBE");
    expect(html).not.toContain("d1g3st9");
    expect(html).not.toMatch(/\/src\/|\.ts:\d|stack|exception|undefined|null|\b500\b/i);
    const visibleText = html.replaceAll(/<[^>]*>/g, " ");
    expect(visibleText).not.toMatch(/\d{3,}/);
  });

  it("does not blame the user", () => {
    expect(html).not.toMatch(/you entered|invalid|your fault|wrong input/i);
  });

  it("sets its own title with the React 19 title element", () => {
    expect(html).toContain(`<title>${copy.documentTitle}</title>`);
    expect(copy.documentTitle).toBe("Something went wrong | Nutrelia");
  });

  it("has exactly one Try again button that calls reset", () => {
    const tree = ErrorPage({ reset });
    const buttons = findByType(tree, Button);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.props["type"]).toBe("button");
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(copy.retry);
    const onClick = buttons[0]?.props["onClick"];
    expect(onClick).toBe(reset);
    (onClick as () => void)();
    expect(reset).toHaveBeenCalledOnce();
  });

  it("hides the decorative icon from assistive technology", () => {
    expect(html).toMatch(/<span aria-hidden="true"[^>]*><svg/);
  });
});
