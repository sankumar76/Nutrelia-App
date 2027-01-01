import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequestError } from "../../src/instrumentation";

// NUT-153 AC-10: the `request.failed` line is written in a `finally`, so a throw from the SDK cannot
// drop it. It lives here because the Sentry contract (T7) lets `src/` name the SDK only in a static
// import, and this test replaces the SDK.

const { sdkError } = vi.hoisted(() => ({ sdkError: new Error("sdk failure") }));

vi.mock("@sentry/nextjs", () => ({
  captureRequestError: () => {
    throw sdkError;
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("onRequestError (AC-10)", () => {
  it("writes request.failed even when the SDK call throws", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(
      onRequestError(
        new Error("render failure"),
        { path: "/dev/fail", method: "GET", headers: { "x-request-id": "abcdef0123456789" } },
        { routerKind: "App Router", routePath: "/dev/fail", routeType: "render" },
      ),
    ).rejects.toBe(sdkError);

    expect(written.mock.calls.map(([line]) => JSON.parse(String(line)) as unknown)).toEqual([
      { level: "error", event: "request.failed", requestId: "abcdef0123456789" },
    ]);
  });
});
