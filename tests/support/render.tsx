import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

type AnyElement = ReactElement<Record<string, unknown>>;

/**
 * Replaces every async Server Component in a tree by what it renders, so that
 * `renderToStaticMarkup` (synchronous) can print a page built from them. Client and plain function
 * components are left for React to render. Test-only.
 */
async function resolveAsync(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolveAsync));
  if (!isValidElement<Record<string, unknown>>(node)) return node;
  const element: AnyElement = node;
  const { type, props } = element;
  if (typeof type === "function" && type.constructor.name === "AsyncFunction") {
    const render = type as (props: Record<string, unknown>) => Promise<ReactNode>;
    return resolveAsync(await render(props));
  }
  if (props["children"] === undefined) return element;
  const children = await resolveAsync(props["children"] as ReactNode);
  return { ...element, props: { ...props, children } } as AnyElement;
}

/** Renders a tree that may contain async Server Components to static HTML. */
export async function renderServerToHtml(node: ReactNode): Promise<string> {
  return renderToStaticMarkup(<>{await resolveAsync(node)}</>);
}
