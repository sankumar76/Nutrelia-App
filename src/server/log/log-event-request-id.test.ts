import { afterEach, describe, expect, it, vi } from "vitest";
import { logError, logInfo, logWarn } from "./log-event";
import { runWithRequestId } from "./request-context";

// NUT-116 AC-1: every log line written while serving a request carries the same requestId.

const REQUEST_ID = "req-0123456789";

afterEach(() => {
  vi.restoreAllMocks();
});

function captured() {
  const lines: string[] = [];
  const sink = (value: unknown) => lines.push(String(value));
  vi.spyOn(console, "error").mockImplementation(sink);
  vi.spyOn(console, "info").mockImplementation(sink);
  vi.spyOn(console, "warn").mockImplementation(sink);
  return lines;
}

describe("log lines carry the request ID (AC-1)", () => {
  it("adds requestId to error, info and warn lines inside a request, as single-line JSON", () => {
    const lines = captured();
    runWithRequestId(REQUEST_ID, () => {
      logError("register.failed", { code: "P2002" });
      logInfo("auth.login.succeeded");
      logWarn("auth.login.failed", { reason: "bad_credentials" });
    });

    expect(lines).toHaveLength(3);
    for (const text of lines) {
      expect(text).not.toContain("\n");
      expect(JSON.parse(text)).toMatchObject({ requestId: REQUEST_ID });
    }
    expect(JSON.parse(lines[0] ?? "")).toEqual({
      level: "error",
      event: "register.failed",
      code: "P2002",
      requestId: REQUEST_ID,
    });
  });

  it("carries the ID across an await inside the request", async () => {
    const lines = captured();
    await runWithRequestId(REQUEST_ID, async () => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      logWarn("auth.login.failed");
    });
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({ requestId: REQUEST_ID });
  });

  it("writes no requestId key outside a request", () => {
    const lines = captured();
    logError("boot.failed");
    expect(JSON.parse(lines[0] ?? "")).toEqual({ level: "error", event: "boot.failed" });
  });

  it("the carrier wins over a field of the same name that a cast sneaked in", () => {
    const lines = captured();
    const smuggled = JSON.parse('{"requestId":"attacker-chosen-id"}') as Record<string, never>;
    runWithRequestId(REQUEST_ID, () => {
      logError("x.failed", smuggled);
    });
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({ requestId: REQUEST_ID });
  });
});
