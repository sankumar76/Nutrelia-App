import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import messages from "@/messages/en.json";
import copy from "@/messages/error-page.en.json";
import ErrorPage from "./error";

// NUT-15 AC-6: the error page is verified by rendering it (PO decision OQ-2; there is no /dev/fail
// in this story). The Next.js error boundary passes `error` too; the page must never show it.

/** The props this test reads from the elements it finds. */
interface Probe {
  readonly children?: ReactNode;
  readonly type?: unknown;
  readonly onClick?: unknown;
}

function isNodeList(node: ReactNode): node is ReactNode[] {
  return Array.isArray(node);
}

/** Elements of a given component type in an element tree, without rendering any component. */
function findByType(node: ReactNode, type: unknown): ReactElement<Probe>[] {
  if (isNodeList(node)) return node.flatMap((child) => findByType(child, type));
  if (!isValidElement<Probe>(node)) return [];
  const own = node.type === type ? [node] : [];
  return [...own, ...findByType(node.props.children, type)];
}

const leakyError = Object.assign(new Error("SECRET-QA-PROBE-7f3a at /src/server/db.ts:42"), {
  digest: "d1g3st9",
});

describe("error page (AC-6)", () => {
  const reset = vi.fn();
  const retry = vi.fn();
  // Next.js passes `error`, `reset` and `retry`; the page takes only `retry` and must still show
  // nothing of `error`. A spread keeps the extra props out of the component's declared type.
  const nextProps = { error: leakyError, reset, retry };
  const html = renderToStaticMarkup(<ErrorPage {...nextProps} />);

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
  });

  it("builds its title from the app title template, so the brand has one source (STD-02)", () => {
    expect(copy.documentTitle).toBe(messages.App.titleTemplate.replace("%s", copy.title));
  });

  it("has exactly one Try again button that calls retry, not reset (QLT-01)", () => {
    const tree = ErrorPage({ retry });
    const buttons = findByType(tree, Button);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.props.type).toBe("button");
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(copy.retry);
    // `retry` refreshes the route and clears the boundary; `reset` alone cannot recover from a
    // Server Component error, so the button must hold `retry` itself.
    const onClick = buttons[0]?.props.onClick;
    expect(onClick).toBe(retry);
    expect(onClick).not.toBe(reset);
  });

  it("hides the decorative icon from assistive technology", () => {
    expect(html).toMatch(/<span aria-hidden="true"[^>]*><svg/);
  });
});
