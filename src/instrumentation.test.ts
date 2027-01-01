import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../tests/support/auth-secret";

const SENTINEL = "SENTINEL_SECRET_7f3a9c";

/** Thrown by the `process.exit` stub so execution stops where a real exit would. */
class ExitCalled extends Error {}

async function loadRegister(): Promise<() => Promise<void>> {
  // A fresh module graph clears the `getEnv()` cache between cases.
  vi.resetModules();
  const { register } = await import("./instrumentation");
  return register;
}

describe("onRequestError (NUT-153 AC-10)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.doUnmock("@sentry/nextjs");
  });

  it("writes request.failed even when the SDK call throws", async () => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    const sdkError = new Error("sdk failure");
    vi.resetModules();
    vi.doMock("@sentry/nextjs", () => ({
      captureRequestError: () => {
        throw sdkError;
      },
    }));
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { onRequestError } = await import("./instrumentation");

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

describe("register() boot validation (AC-6, QLT-01, QLT-02)", () => {
  let exit: MockInstance<typeof process.exit>;
  let consoleError: MockInstance<typeof console.error>;

  beforeEach(() => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", "postgresql://user:password@localhost:5432/app");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "postgresql://user:password@localhost:5432/app");
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
    exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new ExitCalled();
    });
    consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.doUnmock("@/server/config/env");
  });

  it("AC-6: exits with code 1 and names an invalid variable, never its value", async () => {
    vi.stubEnv("APP_ENV", `prod-${SENTINEL}`);
    const register = await loadRegister();

    await expect(register()).rejects.toBeInstanceOf(ExitCalled);

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(consoleError).toHaveBeenCalledOnce();
    expect(String(consoleError.mock.calls[0]?.[0])).toContain("APP_ENV (invalid)");
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(SENTINEL);
  });

  it("AC-6: exits with code 1 and names a missing variable", async () => {
    vi.stubEnv("EMAIL_TRANSPORT", "");
    const register = await loadRegister();

    await expect(register()).rejects.toBeInstanceOf(ExitCalled);

    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(String(consoleError.mock.calls[0]?.[0])).toContain("EMAIL_TRANSPORT (missing)");
  });

  it("AC-6: resolves without exiting or logging when the environment is valid", async () => {
    const register = await loadRegister();

    await expect(register()).resolves.toBeUndefined();

    expect(exit).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("AC-6: skips validation outside the Node.js runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    vi.stubEnv("APP_ENV", "");
    const register = await loadRegister();

    await expect(register()).resolves.toBeUndefined();

    expect(exit).not.toHaveBeenCalled();
  });

  it("AC-6: re-throws errors that are not environment validation errors", async () => {
    const boom = new TypeError("boom");
    vi.resetModules();
    vi.doMock("@/server/config/env", () => ({
      EnvValidationError: class EnvValidationError extends Error {},
      getEnv: () => {
        throw boom;
      },
    }));
    const { register } = await import("./instrumentation");

    await expect(register()).rejects.toBe(boom);

    expect(exit).not.toHaveBeenCalled();
  });
});
