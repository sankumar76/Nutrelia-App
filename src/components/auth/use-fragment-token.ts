"use client";

import { useEffect, useRef } from "react";
import { isTokenFragment, tokenFromFragment } from "@/lib/fragment-token";

/**
 * Reads the token of `#token=...`, removes it from the address bar at once and hands it to
 * `onToken`; `undefined` means the page was opened without one. It is shared by the pages a mailed
 * link opens (verification, and the password reset of STORY-02.04).
 *
 * The read waits one tick, after every effect of the page has run, so that the router has taken over
 * `history.replaceState` and does not bring the fragment back later. A link pasted into the same tab
 * changes only the fragment and loads no page, so `hashchange` is read too.
 */
export function useFragmentToken(onToken: (token: string | undefined) => void): void {
  const handler = useRef(onToken);
  useEffect(() => {
    handler.current = onToken;
  }, [onToken]);

  useEffect(() => {
    const take = (): string | undefined => {
      const { hash, pathname, search } = window.location;
      // Only a token is removed: `#main-content` (the skip link) and the like stay.
      if (isTokenFragment(hash)) window.history.replaceState(null, "", pathname + search);
      return tokenFromFragment(hash);
    };
    const first = setTimeout(() => {
      handler.current(take());
    }, 0);
    const onHashChange = (): void => {
      const token = take();
      if (token !== undefined) handler.current(token);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);
}
