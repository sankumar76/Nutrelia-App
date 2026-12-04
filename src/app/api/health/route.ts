import { isDatabaseUp } from "@/server/health";

// Always evaluated per request: a build-time "ok" would hide an outage from a monitor.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Public liveness probe (architecture section 6). The body carries no data, version or error text. */
export async function GET(): Promise<Response> {
  if (await isDatabaseUp()) {
    return Response.json({ status: "ok", db: "ok" }, { headers: NO_STORE });
  }
  // A short fixed line only: the cause stays out of the log too (see isDatabaseUp).
  console.error("health: database check failed");
  return Response.json({ status: "error", db: "down" }, { status: 503, headers: NO_STORE });
}
