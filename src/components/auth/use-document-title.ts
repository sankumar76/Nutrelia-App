"use client";

import { useEffect } from "react";

/**
 * The document title of a screen that changes in place; `undefined` leaves the title as it is.
 *
 * Setting it once is not enough: Next renders the page's own `<title>`, and a router update that is
 * still pending (the one `history.replaceState` starts when a mailed token is removed) puts it back
 * after the new state is on screen. So the title is kept while the state is shown.
 */
export function useDocumentTitle(title: string | undefined): void {
  useEffect(() => {
    if (title === undefined) return undefined;
    const apply = (): void => {
      if (document.title === title) return;
      document.title = title;
      // Forget our own write: a title the browser reads back differently must not loop.
      observer.takeRecords();
    };
    const observer = new MutationObserver(apply);
    apply();
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
    };
  }, [title]);
}
