"use client";

import { TriangleAlertIcon } from "lucide-react";
import { MessagePage } from "@/components/app-shell/message-page";
import { Button } from "@/components/ui/button";
import text from "@/messages/error-page.en.json";

/**
 * The error page (UX section 6, SCR-24; NUT-15 AC-6): plain words, says saved entries are safe,
 * one "Try again" button. It never shows the error, its message or a digest. "Try again" calls
 * `retry`, which refreshes the route and then clears the boundary; `reset` alone only re-renders
 * the cached payload and cannot recover from a Server Component error (QLT-01). A Client Component
 * as Next.js requires, and in the root segment, so everything it imports loads on every route
 * (PRF-02). Its four strings therefore live in `messages/error-page.en.json`, not in `en.json`:
 * the bundler cannot tree-shake a JSON file, and importing `en.json` here shipped every string of
 * the app, the component gallery included, to the browser. The root layout has no message provider
 * (architecture section 10). The title is set with the React 19 `<title>` element (UX section 4.3).
 */
export default function ErrorPage({ retry }: { readonly retry: () => void }) {
  return (
    <>
      <title>{text.documentTitle}</title>
      <MessagePage icon={<TriangleAlertIcon />} title={text.title} body={text.body}>
        <Button type="button" onClick={retry}>
          {text.retry}
        </Button>
      </MessagePage>
    </>
  );
}
