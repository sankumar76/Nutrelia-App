import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import ErrorPage from "@/app/error";
import copy from "@/messages/error-page.en.json";

// NUT-15 AC6-01 to AC6-03 and AC6-10 (QLT-01): the binding AC-6 proof is a render of error.tsx
// with a thrown error (PO OQ-2: the story has no production trigger, /dev/fail is STORY-01.08).
// error.tsx must wire its button to `retry` (refresh the route, then clear the boundary), not to
// `reset`, which only re-renders the cached payload and cannot recover a Server Component error.

type Props = Record<string, unknown>;

function findByType(node: ReactNode, type: unknown): ReactElement<Props>[] {
  if (Array.isArray(node)) return (node as ReactNode[]).flatMap((c) => findByType(c, type));
  if (!isValidElement<Props>(node)) return [];
  const own = node.type === type ? [node] : [];
  return [...own, ...findByType(node.props["children"] as ReactNode, type)];
}

// The component is typed for the props Next.js gives it; QA passes both names so the test states
// which one the button must use rather than depending on the declared type.
const Page = ErrorPage as unknown as (props: {
  error: Error;
  reset: () => void;
  retry: () => void;
}) => ReactElement;

const thrown = Object.assign(new Error("SECRET-QA-PROBE-7f3a at /src/server/db.ts:42"), {
  digest: "d1g3st9",
});

describe("AC6 error page (QA acceptance)", () => {
  it("AC6-03: exactly one button, type=button, label from the message file, wired to retry and not to reset", () => {
    const retry = vi.fn();
    const reset = vi.fn();
    const buttons = findByType(Page({ error: thrown, reset, retry }), Button);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.props["type"]).toBe("button");
    const onClick = buttons[0]?.props["onClick"] as (() => void) | undefined;
    expect(onClick).toBe(retry);
    onClick?.();
    expect(retry).toHaveBeenCalledOnce();
    expect(reset).not.toHaveBeenCalled();
    const html = renderToStaticMarkup(createElement(Page, { error: thrown, reset, retry }));
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(`>${copy.retry}<`);
  });

  it("AC6-10: no message, digest, path or stack of the thrown error reaches the markup", () => {
    const html = renderToStaticMarkup(
      createElement(Page, { error: thrown, reset: vi.fn(), retry: vi.fn() }),
    );
    expect(html).not.toContain("SECRET-QA-PROBE");
    expect(html).not.toContain("d1g3st9");
    expect(html).not.toMatch(/\/src\/|\.ts:\d/);
  });

  it("AC6-01: says what happened and that saved entries are safe, one H1, one main", () => {
    const html = renderToStaticMarkup(
      createElement(Page, { error: thrown, reset: vi.fn(), retry: vi.fn() }),
    );
    expect(html).toContain(copy.title);
    expect(html).toContain(copy.body);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<main/g)).toHaveLength(1);
  });
});
