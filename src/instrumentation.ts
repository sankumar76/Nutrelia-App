import * as Sentry from "@sentry/nextjs";

/**
 * Next.js passes every server-side request error here. Without a Sentry client (no `SENTRY_DSN`) it
 * does nothing; with one, `beforeSend` keeps only the allow-listed fields (architecture section 8, S2).
 */
export const onRequestError = Sentry.captureRequestError;

/**
 * Runs once when the server starts. Validating the environment here makes a bad configuration
 * fail at boot (AC-6) instead of on the first request that happens to read a variable. It then
 * loads the one Sentry `init` (NUT-116).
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
    // Names only, never values (EnvValidationError guarantees it).
    console.error(error.message);
    // Next.js caches a rejected `register()` and answers every request with HTTP 500, so a
    // thrown error would leave a live but broken server. Exit instead (AC-6 fail fast).
    process.exit(1);
  }

  // After the environment check, so a refused `SENTRY_*` name never reaches `init` (S6). Without a DSN
  // the file calls no `init`. Architecture section 8 T4 holds this order: guard, `getEnv()`, import.
  await import("./sentry.server.config");
}
