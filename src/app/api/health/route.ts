import { isDatabaseUp } from "@/server/health";

// Always evaluated per request: a build-time "ok" would hide an outage from a monitor.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Deep health check (architecture section 6): runs `SELECT 1` on the database, so it wakes Neon.
 * It is for people, QA, CI and incident checks, and must never be polled or scheduled (use the
 * database-free `/api/live` for monitors). The body carries no data, version or error text.
 */
export async function GET(): Promise<Response> {
  const result = await isDatabaseUp();
  if (result.up) {
    return Response.json({ status: "ok", db: "ok" }, { headers: NO_STORE });
  }
  // Fixed text plus an allow-listed reason (see isDatabaseUp); never the error message.
  console.error(`health: database check failed (${result.reason})`);
  return Response.json({ status: "error", db: "down" }, { status: 503, headers: NO_STORE });
}
