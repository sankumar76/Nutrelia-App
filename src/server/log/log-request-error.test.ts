import { afterEach, describe, expect, it, vi } from "vitest";
import { logRequestError } from "./log-request-error";

// NUT-153 AC-7: the one log line of a failed request (NFR-13, NFR-04).

afterEach(() => {
  vi.restoreAllMocks();
});

function linesFor(headers: Parameters<typeof logRequestError>[0]): unknown[] {
  const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
  logRequestError(headers);
  return written.mock.calls.map(([line]) => JSON.parse(String(line)) as unknown);
}

describe("logRequestError", () => {
  it("writes the event and the request ID, and nothing else from the headers", () => {
    const headers = { "x-request-id": "abcdef0123456789", cookie: "session=synthetic" };
    expect(linesFor(headers)).toEqual([
      { level: "error", event: "request.failed", requestId: "abcdef0123456789" },
    ]);
  });

  it.each([[{}], [{ "x-request-id": ["a1b2c3d4e5", "f6"] }], [{ "x-request-id": "bad id!" }]])(
    "writes a line without an ID for %j",
    (headers) => {
      expect(linesFor(headers)).toEqual([{ level: "error", event: "request.failed" }]);
    },
  );
});
