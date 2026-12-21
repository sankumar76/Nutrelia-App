import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";

// NUT-116 AC-6 (architecture section 8, S6): the boot check refuses every SENTRY_* name except
// SENTRY_DSN, before any Sentry file could be imported (none exists yet in this commit).

const SENTINEL = "SENTINEL_SECRET_7f3a9c";
/** A synthetic project address on a reserved test domain; no real DSN anywhere (D-005). */
const TEST_DSN = "https://publickey@o0.ingest.example.test/1";

class ExitCalled extends Error {}

async function loadRegister(): Promise<() => Promise<void>> {
  vi.resetModules();
  const { register } = await import("../../src/instrumentation");
  return register;
}

describe("register() boot refusal of SENTRY_* names (AC-6)", () => {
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
  });

  it.each([
    ["an S6 name", "SENTRY_TRACES_SAMPLE_RATE", "1"],
    ["an empty value", "SENTRY_SPOTLIGHT", ""],
    ["a lower-case name", "sentry_debug", SENTINEL],
  ])(
    "%s: exits with code 1 and names the variable, never its value",
    async (_label, name, value) => {
      vi.stubEnv(name, value);
      const register = await loadRegister();

      await expect(register()).rejects.toBeInstanceOf(ExitCalled);

      expect(exit).toHaveBeenCalledExactlyOnceWith(1);
      expect(String(consoleError.mock.calls[0]?.[0])).toContain(name);
      expect(JSON.stringify(consoleError.mock.calls)).not.toContain(SENTINEL);
    },
  );

  it("SENTRY_DSN alone is accepted: no exit, no log", async () => {
    vi.stubEnv("SENTRY_DSN", TEST_DSN);
    const register = await loadRegister();

    await expect(register()).resolves.toBeUndefined();

    expect(exit).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("no SENTRY_DSN: the app boots normally", async () => {
    const register = await loadRegister();

    await expect(register()).resolves.toBeUndefined();

    expect(exit).not.toHaveBeenCalled();
  });
});
