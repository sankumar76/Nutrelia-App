import { decideBuild } from "../../scripts/vercel-build.ts";
import { APP_ENVS, type AppEnv, type EnvSource } from "../../src/server/config/env-schema.ts";

// The seed writes demo accounts with a known password, so it must never run where it is not meant
// to (architecture section 9.2 rule 4, NUT-12 review SEC-02, gate condition C24, NUT-18 AC-10).
// The seed command can be started without `vercel-build`, so the seed applies the same guard itself:
// the function `vercel-build` uses (not a copy), plus an `APP_ENV` from the env schema's allow-list.

export type SeedPermission =
  | { readonly allowed: true; readonly appEnv: AppEnv }
  | { readonly allowed: false; readonly message: string };

/**
 * Decides whether the seed may start. Runs before the seed reads `DATABASE_URL_UNPOOLED` or opens
 * any connection. The message names the variable that failed, never a value. `APP_ENV` must be
 * exactly one of the allowed words: `Preview`, ` preview` and `production` all refuse.
 */
export function assertSeedAllowed(env: EnvSource): SeedPermission {
  const decision = decideBuild(env);
  if (!decision.run) {
    return {
      allowed: false,
      message: `Seed refused to run (the same guard as vercel-build). ${decision.reason}`,
    };
  }
  const appEnv = APP_ENVS.find((allowed) => allowed === env["APP_ENV"]);
  if (appEnv === undefined) {
    return {
      allowed: false,
      message:
        `Seed refused to run: APP_ENV must be set to one of ${APP_ENVS.join(", ")}. ` +
        "Nothing was changed.",
    };
  }
  return { allowed: true, appEnv };
}
