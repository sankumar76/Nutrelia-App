/**
 * Runs once when the server starts. Validating the environment here makes a bad configuration
 * fail at boot (AC-6) instead of on the first request that happens to read a variable.
 */
export async function register(): Promise<void> {
  if (process.env["NEXT_RUNTIME"] === "nodejs") {
    const { getEnv } = await import("@/server/config/env");
    getEnv();
  }
}
