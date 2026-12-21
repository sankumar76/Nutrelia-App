import { isDatabaseUp } from "@/server/health";
import { logError } from "@/server/log/log-event";
import { OPS_EVENTS } from "@/server/log/ops-events";
import { withRequestContext } from "@/server/log/with-request-context";

// Always evaluated per request: a build-time "ok" would hide an outage from a monitor.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Deep health check (architecture section 6): runs `SELECT 1` on the database, so it wakes Neon.
 * It is for people, QA, CI and incident checks, and must never be polled or scheduled (use the
 * database-free `/api/live` for monitors). The body carries no data, version or error text.
 */
export function GET(): Promise<Response> {
  // Inside the request carrier, so the 503 line carries this request's ID (NUT-116 AC-1 (a)).
  return withRequestContext(async () => {
    const result = await isDatabaseUp();
    if (result.up) {
      return Response.json({ status: "ok", db: "ok" }, { headers: NO_STORE });
    }
    // A fixed event name and an allow-listed reason (see isDatabaseUp); never the error message.
    logError(OPS_EVENTS.HEALTH_DB_FAILED, { reason: result.reason });
    return Response.json({ status: "error", db: "down" }, { status: 503, headers: NO_STORE });
  });
}
