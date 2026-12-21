import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

// NUT-116 AC-1 (a): `/api/health` runs inside `withRequestContext`, so its 503 line is one JSON line
// with a fixed event name, an allow-listed reason and the request's `requestId`.

const probe = vi.hoisted((): { result: { up: boolean; reason?: string } } => ({
  result: { up: false, reason: "unreachable" },
}));

vi.mock("@/server/health", () => ({ isDatabaseUp: () => Promise.resolve(probe.result) }));
vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ "x-request-id": "forwarded-request-0001" })),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/health (AC-1 (a))", () => {
  it("with the database down answers 503 and writes exactly one JSON line with the request ID", async () => {
    probe.result = { up: false, reason: "timeout" };
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "error", db: "down" });
    expect(error.mock.calls).toEqual([
      [
        JSON.stringify({
          level: "error",
          event: "health.db.failed",
          reason: "timeout",
          requestId: "forwarded-request-0001",
        }),
      ],
    ]);
  });

  it("with the database up writes no line", async () => {
    probe.result = { up: true };
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(error).not.toHaveBeenCalled();
  });
});
