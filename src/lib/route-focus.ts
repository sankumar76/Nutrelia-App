/** What the helper needs from `document`: a lookup that may return something focusable. */
export interface HeadingRoot {
  querySelector: (selector: string) => { focus: () => void } | null;
}

/**
 * After a client-side route change, moves focus to the new page's H1 so keyboard and screen-reader
 * users start at the top of the new page (NUT-15 AC-7, UX section 8). Returns true when focus
 * moved. It does nothing when the path is the same as before (the first load, and a change of the
 * query or hash only) and when the page has no H1.
 */
export function focusHeadingAfterRouteChange(
  previousPath: string,
  currentPath: string,
  root: HeadingRoot,
): boolean {
  if (previousPath === currentPath) return false;
  const heading = root.querySelector("h1");
  if (heading === null) return false;
  heading.focus();
  return true;
}
