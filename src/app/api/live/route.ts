// Liveness for uptime monitors and any other scheduled caller (architecture section 6, probe rule).
// It must never touch the database, directly or through an import: Neon suspends compute after
// 5 minutes idle, so a monitor that queries it every few minutes would keep it awake around the
// clock and use up the free compute allowance. Do not import the database client or the
// health probe here. For a database check use `GET /api/health`, which is for people, QA and CI only.

// Always evaluated per request: a build-time "ok" would hide a dead function from a monitor.
export const dynamic = "force-dynamic";

/** Proves the function runtime is up. The body carries no data, version or error text. */
export function GET(): Response {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
