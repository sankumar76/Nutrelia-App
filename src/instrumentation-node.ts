/**
 * The Node.js half of `register()` (NUT-153 AC-10, architecture section 8 T4): the only boot module.
 * It is reached only by the guarded dynamic import in src/instrumentation.ts, so the Edge build of
 * the instrumentation file never sees `process.exit`. Nothing here runs at import time.
 *
 * Validating the environment at boot makes a bad configuration fail when the server starts (AC-6)
 * instead of on the first request that happens to read a variable. Then it loads the one Sentry
 * `init` (NUT-116).
 */
export async function registerNode(): Promise<void> {
  const { getEnv, EnvValidationError } = await import("@/server/config/env");
  try {
    getEnv();
  } catch (error) {
    // Anything else is a bug, not a configuration problem: keep Next.js's normal error path.
    if (!(error instanceof EnvValidationError)) throw error;
    // Names only, never values (EnvValidationError guarantees it).
    console.error(error.message);
    // Next.js caches a rejected `register()` and answers every request with HTTP 500, so a
    // thrown error would leave a live but broken server. Exit instead (AC-6 fail fast).
    process.exit(1);
  }

  // After the environment check, so a refused `SENTRY_*` name never reaches `init` (S6). Without a DSN
  // the file calls no `init`. Architecture section 8 T4 holds this order: `getEnv()`, then the import.
  await import("./sentry.server.config");
}
