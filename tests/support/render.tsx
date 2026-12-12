import { cloneElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

interface WithChildren {
  readonly children?: ReactNode;
}

type AsyncComponent = (props: WithChildren) => Promise<ReactNode>;

function isNodeList(node: ReactNode): node is ReactNode[] {
  return Array.isArray(node);
}

/** An async function component, which is what an async Server Component is. */
function isAsyncComponent(type: unknown): type is AsyncComponent {
  return typeof type === "function" && type.constructor.name === "AsyncFunction";
}

/**
 * Replaces every async Server Component in a tree by what it renders, so that
 * `renderToStaticMarkup` (synchronous) can print a page built from them. Client and plain function
 * components are left for React to render. Test-only.
 */
async function resolveAsync(node: ReactNode): Promise<ReactNode> {
  if (isNodeList(node)) return Promise.all(node.map(resolveAsync));
  if (!isValidElement<WithChildren>(node)) return node;
  if (isAsyncComponent(node.type)) return resolveAsync(await node.type(node.props));
  if (node.props.children === undefined) return node;
  return cloneElement(node, { children: await resolveAsync(node.props.children) });
}

/** Renders a tree that may contain async Server Components to static HTML. */
export async function renderServerToHtml(node: ReactNode): Promise<string> {
  return renderToStaticMarkup(<>{await resolveAsync(node)}</>);
}
