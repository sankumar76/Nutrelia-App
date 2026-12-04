/**
 * Runs once when the server starts. Validating the environment here makes a bad configuration
 * fail at boot (AC-6) instead of on the first request that happens to read a variable.
 */
export async function register(): Promise<void> {
  // The edge runtime has no `process.exit`, and the env module is server-only.
  if (process.env["NEXT_RUNTIME"] !== "nodejs") return;

  const { getEnv, EnvValidationError } = await import("@/server/config/env");
  try {
    getEnv();
  } catch (error) {
    // Anything else is a bug, not a configuration problem: keep Next.js's normal error path.
    if (!(error instanceof EnvValidationError)) throw error;
    // Names only, never values (EnvValidationError guarantees it). The redacting logger arrives
    // in STORY-01.08.
    console.error(error.message);
    // Next.js caches a rejected `register()` and answers every request with HTTP 500, so a
    // thrown error would leave a live but broken server. Exit instead (AC-6 fail fast).
    process.exit(1);
  }
}
