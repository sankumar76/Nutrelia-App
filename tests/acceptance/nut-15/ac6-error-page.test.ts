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

const thrown = Object.assign(new Error("SECRET-QA-PROBE-7f3a at /src/server/db.ts:42"), {
  digest: "d1g3st9",
});

// Next.js passes `error`, `reset` and `retry`; the page declares only `retry`. Each test passes a typed
// object variable (no excess-property error), so a renamed `retry` prop fails tsc instead of being
// hidden by a cast.
describe("AC6 error page (QA acceptance)", () => {
  it("AC6-03: exactly one button, type=button, label from the message file, wired to retry and not to reset", () => {
    const retry = vi.fn();
    const reset = vi.fn();
    const props = { error: thrown, reset, retry };
    const buttons = findByType(ErrorPage(props), Button);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.props.type).toBe("button");
    expect(buttons[0]?.props.onClick).toBe(retry);
    expect(buttons[0]?.props.onClick).not.toBe(reset);
    expect(reset).not.toHaveBeenCalled();
    const html = renderToStaticMarkup(createElement(ErrorPage, props));
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(`>${copy.retry}<`);
  });

  it("AC6-10: no message, digest, path or stack of the thrown error reaches the markup", () => {
    const props = { error: thrown, reset: vi.fn(), retry: vi.fn() };
    const html = renderToStaticMarkup(createElement(ErrorPage, props));
    expect(html).not.toContain("SECRET-QA-PROBE");
    expect(html).not.toContain("d1g3st9");
    expect(html).not.toMatch(/\/src\/|\.ts:\d/);
  });

  it("AC6-01: says what happened and that saved entries are safe, one H1, one main", () => {
    const props = { error: thrown, reset: vi.fn(), retry: vi.fn() };
    const html = renderToStaticMarkup(createElement(ErrorPage, props));
    expect(html).toContain(copy.title);
    expect(html).toContain(copy.body);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.match(/<main/g)).toHaveLength(1);
  });
});
