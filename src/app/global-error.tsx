"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { MessagePage } from "@/components/app-shell/message-page";
import text from "@/messages/error-page.en.json";
import "./globals.css";

// The error page for a fault in the root layout itself (NUT-153 AC-8, ux-spec 4.8.1, #45). It
// replaces that layout, so it brings its own <html> and <body>, the global stylesheet, and no
// provider and no Sentry SDK: the server fault reaches Sentry through `onRequestError`. It takes no
// props on purpose, so it cannot show the error, its digest or anything that identifies the request.
// The strings are the ones of `error.tsx`, and the title is the React 19 `<title>` element.
//
// The button is a plain element, not the shared `Button`: this file loads on every route and the
// bundler gives it its own copy of what it imports, so `Button` would put `/register` over the
// first-load budget (architecture section 7). Its classes are those of the default variant.

const DARK_QUERY = "(prefers-color-scheme: dark)";

// The root layout's theme comes from a provider class, which does not exist here, so this page
// follows the system setting.
function subscribeToColourScheme(onChange: () => void): () => void {
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

const systemIsDark = (): boolean => window.matchMedia(DARK_QUERY).matches;
const serverIsDark = (): boolean => false;

// A full reload: the layout that failed has to be rendered again from the server.
const reload = (): void => {
  window.location.reload();
};

export default function GlobalError() {
  const dark = useSyncExternalStore(subscribeToColourScheme, systemIsDark, serverIsDark);

  return (
    // The root layout's `next/font` variable is missing here; without a value the font token is
    // invalid and the browser falls back to a serif face.
    <html lang="en" className={`[--font-inter:system-ui] ${dark ? "dark" : ""}`}>
      <body className="flex min-h-svh flex-col">
        <title>{text.documentTitle}</title>
        <MessagePage icon={<TriangleAlertIcon />} title={text.title} body={text.body}>
          <button
            type="button"
            onClick={reload}
            className="bg-primary text-primary-foreground hover:bg-brand-hover inline-flex min-h-(--tap) items-center justify-center rounded-lg px-4 text-sm font-medium transition-colors"
          >
            {text.retry}
          </button>
        </MessagePage>
      </body>
    </html>
  );
}
