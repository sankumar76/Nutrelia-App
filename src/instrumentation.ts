import * as Sentry from "@sentry/nextjs";

/**
 * Next.js passes every server-side request error here (a Server Component, route handler or Server
 * Action fault; never `notFound()` or a redirect).
 *
 * The report goes to Sentry first: without a client (no `SENTRY_DSN`) that does nothing, and with
 * one, `beforeSend` keeps only the allow-listed fields (architecture section 8, S2). Then one log
 * line carries the request ID, so a fault can be found in the server log (NFR-13). The line is
 * written in a `finally`, so a throw from the SDK cannot drop it.
 */
export async function onRequestError(
  ...args: Parameters<typeof Sentry.captureRequestError>
): Promise<void> {
  try {
    Sentry.captureRequestError(...args);
  } finally {
    // The logger is Node-only (server-only, AsyncLocalStorage).
    if (process.env["NEXT_RUNTIME"] === "nodejs") {
      const { logRequestError } = await import("./server/log/log-request-error");
      logRequestError(args[1].headers);
    }
  }
}

/**
 * Runs once when the server starts. The boot check and the one Sentry `init` are Node-only, so they
 * live in ./instrumentation-node.ts behind this guard (NUT-153 AC-10, architecture section 8 T4):
 * with `process.exit` in this file, the Edge build of it printed a warning.
 */
export async function register(): Promise<void> {
  if (process.env["NEXT_RUNTIME"] === "nodejs") {
    const { registerNode } = await import("./instrumentation-node");
    await registerNode();
  }
}
