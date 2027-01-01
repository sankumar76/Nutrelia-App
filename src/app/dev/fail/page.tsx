import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getNotFoundMetadata } from "@/components/app-shell/not-found-content";
import { isDevPageEnv } from "@/server/config/dev-pages-config";
import { getEnv } from "@/server/config/env";

// The one deliberate failure route (NUT-153 AC-7, #45): it proves the alert path (NFR-13, H6b). It
// throws while rendering, so the request answers 500, the root `error.tsx` renders and Sentry gets
// the event through `onRequestError`. It exists in `local`, `ci` and `preview` only, behind the
// `/dev/*` key gate of `src/proxy.ts`, and is never in production.

async function isOpen(): Promise<boolean> {
  // Render per request: the answer depends on the environment, and a build must not run the probe.
  await connection();
  return isDevPageEnv(getEnv().APP_ENV);
}

export async function generateMetadata(): Promise<Metadata> {
  // A closed probe answers like any unknown URL; an open one keeps the default title, and the error
  // page sets its own.
  return (await isOpen()) ? {} : getNotFoundMetadata();
}

export default async function DevFailPage() {
  // Closed like the other developer pages: `src/proxy.ts` rewrites the request to the unknown path
  // first, and this is the second layer.
  if (!(await isOpen())) notFound();
  // A fixed upper-case code: the Sentry scrubber keeps it, so the alert test can find the event.
  throw new Error("DEV_FAIL_PROBE");
}
